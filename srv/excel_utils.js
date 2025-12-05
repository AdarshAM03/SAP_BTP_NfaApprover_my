const ExcelJS = require("exceljs");
const fs = require("fs");
const path = require("path");

// ---------------------------------------------------------------
// ExcelJS Utilities for column conversions
// ---------------------------------------------------------------
ExcelJS.utils = {
    colToNumber: (col) => {
        let number = 0;
        for (let i = 0; i < col.length; i++) {
            number = number * 26 + col.charCodeAt(i) - 64;
        }
        return number;
    },
    colToLetter: (num) => {
        let col = "";
        while (num > 0) {
            const mod = (num - 1) % 26;
            col = String.fromCharCode(65 + mod) + col;
            num = Math.floor((num - mod) / 26);
        }
        return col;
    },
};

// ---------------------------------------------------------------
// Helper: Create Excel Table
// ---------------------------------------------------------------
function generateExcelTable(worksheet, data, startCell, tableName) {
    if (!Array.isArray(data) || data.length === 0) return;

    const headers = Object.keys(data[0]);
    const match = startCell.match(/([A-Z]+)(\d+)/);
    if (!match) throw new Error("Invalid start cell format");

    const [, colLetter, rowStr] = match;
    const startRow = parseInt(rowStr, 10);
    const startCol = ExcelJS.utils.colToNumber(colLetter);

    worksheet.addTable({
        name: tableName,
        ref: startCell,
        headerRow: true,
        style: { theme: "TableStyleMedium2", showRowStripes: true },
        columns: headers.map((h) => ({ name: h, filterButton: true })),
        rows: data.map((item) => headers.map((h) => item[h] ?? "")),
    });

    const endColLetter = ExcelJS.utils.colToLetter(startCol + headers.length - 1);
    const endRow = startRow + data.length;
    return `${startCell}:${endColLetter}${endRow}`;
}

// ---------------------------------------------------------------
// Helper: Get unique awarded vendors
// ---------------------------------------------------------------
function getUniqueAwardedVendors(vendorDetails = []) {
    if (!Array.isArray(vendorDetails)) return [];

    const seen = new Set();
    return vendorDetails
        .filter((v) => v.AwardedVendor === "Yes")
        .filter((v) => {
            const key = v.ProposedVendorCode || v.VendorName || "";
            if (!key) return false;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        });
}

// ---------------------------------------------------------------
// Helper: Create horizontal Key/Value table for vendor
// ---------------------------------------------------------------
function createKeyValueTable(sheet, vendorCode, data, startCell, vendorInfo = {}) {
    if (!data?.length) return;

    const colLetter = startCell.replace(/[0-9]/g, "");
    const rowNumber = parseInt(startCell.replace(/[A-Z]/g, ""), 10);
    const startColIndex = ExcelJS.utils.colToNumber(colLetter);
    let currentRow = rowNumber;

    // Vendor header
    // sheet.getCell(currentRow, startColIndex).value = `Vendor: ${vendorCode}`;
    // sheet.getCell(currentRow, startColIndex).font = { bold: true, size: 12 };

    // Vendor header - merge across all columns of the table
    const totalCols = data.length + 1; // +1 for the first "Keys" column
    sheet.mergeCells(currentRow, startColIndex, currentRow, startColIndex + totalCols - 1);
    sheet.getCell(currentRow, startColIndex).value = `Vendor: ${vendorCode}`;
    sheet.getCell(currentRow, startColIndex).font = { bold: true, size: 12 };
    sheet.getCell(currentRow, startColIndex).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFD3D3D3" }, // light grey
    };
    sheet.getCell(currentRow, startColIndex).alignment = { horizontal: "center", vertical: "middle" };
    currentRow++;

    // currentRow++;

    // Vendor info
    Object.entries(vendorInfo).forEach(([key, val]) => {
        sheet.getCell(currentRow, startColIndex).value = key;
        sheet.getCell(currentRow, startColIndex + 1).value = val;
        currentRow++;
    });

    currentRow++; // empty row for spacing

    const cleanedItems = data.map(
        ({ round, Name, Freight, DiscountPercentage, LabourCost, MaterialCost, PackagingCost, ProcessingCost, LandedPrice, IndianTaxPER }) => ({
            Round: round,
            "Item Name": Name,
            "Freight": Freight,
            "Discount %": DiscountPercentage,
            "Labour Cost": LabourCost,
            "Material Cost": MaterialCost,
            "Packaging Cost": PackagingCost,
            "Processing Cost": ProcessingCost,
            "Landed Price": LandedPrice,
            "Tax": IndianTaxPER

        }));
    // Table header
    const keys = Object.keys(cleanedItems[0]);
    // sheet.getCell(currentRow, startColIndex).value = "Keys";
    // cleanedItems.forEach((obj, i) => {
    //     sheet.getCell(currentRow, startColIndex + i + 1).value = `Round ${obj.round || i + 1}`;
    // });
    sheet.getRow(currentRow).font = { bold: true };
    currentRow++;

    // Table cleanedItems
    keys.forEach((key) => {
        const row = sheet.getRow(currentRow);
        row.getCell(startColIndex).value = key;
        cleanedItems.forEach((obj, j) => {
            row.getCell(startColIndex + j + 1).value = obj[key] ?? "";
            const currentKey = row.getCell(startColIndex + j + 1);
            currentKey.fill = {
                type: "pattern",
                pattern: "solid",
                fgColor: { argb: "FFD3D3D3" }, // light grey
            };
        });
        currentRow++;
    });

    // Styling
    for (let r = rowNumber; r < currentRow; r++) {
        const row = sheet.getRow(r);
        row.eachCell((cell) => {
            cell.alignment = { vertical: "middle", horizontal: "center" };
            cell.border = {
                top: { style: "thin" },
                left: { style: "thin" },
                bottom: { style: "thin" },
                right: { style: "thin" },
            };
        });
    }

    return ExcelJS.utils.colToLetter(startColIndex + data.length + 2); // next start column
}

// ---------------------------------------------------------------
// Main Excel generation function
// ---------------------------------------------------------------
async function generateNfaExcel({ nfaDetails = [], vendorDetails = [], itemDetails = [] }, NfaNumber) {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("NFA Sheet");

    // --- Header ---
    sheet.mergeCells("A1:E1");
    const titleCell = sheet.getCell("A1");
    titleCell.value = `Comparative Statement for ${NfaNumber}`;
    titleCell.font = { bold: true, size: 14 };
    titleCell.alignment = { horizontal: "center", vertical: "middle" };
    titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD3D3D3" } };

    //-----Header section-----------------------
    // ---------------------------------------------------------------
    // Helper: style header cells
    // ---------------------------------------------------------------
    function setHeaderCell(sheet, cellRef, value) {
        const cell = sheet.getCell(cellRef);
        cell.value = value;
        cell.font = { bold: true };
        cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFD3D3D3" }, // light grey
        };
        cell.alignment = { horizontal: "center", vertical: "middle" };
        cell.border = {
            top: { style: "thin" },
            left: { style: "thin" },
            bottom: { style: "thin" },
            right: { style: "thin" },
        };
    }


    // ---------------------------------------------------------------
    // Array of all static headers (mix previous and current blocks)
    // ---------------------------------------------------------------
    const headers = [
        // First block
        { cell: "B3", value: "Base Language" },
        { cell: "B4", value: "Departments" },
        { cell: "B5", value: "Baseline Spend" },
        { cell: "B6", value: "Regions" },
        { cell: "B7", value: "Anticipated Contract" },
        { cell: "B8", value: "Last Modified" },

        // Second block
        { cell: "E3", value: "Currency" },
        { cell: "E4", value: "Owner" },
        { cell: "E5", value: "Target Savings %" },
        { cell: "E6", value: "Commodity" },
        { cell: "E7", value: "Version" },
        { cell: "E8", value: "Creation Date" },
    ];

    // ---------------------------------------------------------------
    // Apply styling to all headers
    // ---------------------------------------------------------------
    headers.forEach(h => setHeaderCell(sheet, h.cell, h.value));

    sheet.getCell("C3").value = nfaDetails[0].BaseLanguage;
    sheet.getCell("C4").value = nfaDetails[0].Departments;
    sheet.getCell("C5").value = nfaDetails[0].BaseLineSpend;
    sheet.getCell("C6").value = nfaDetails[0].Regions;
    sheet.getCell("C7").value = nfaDetails[0].AnticipatedContractEffectiveDate;
    sheet.getCell("C8").value = nfaDetails[0].LastModified;
    sheet.getCell("F3").value = nfaDetails[0].Currency;
    sheet.getCell("F4").value = nfaDetails[0].Owner;
    sheet.getCell("F5").value = nfaDetails[0].TargetSavings;
    sheet.getCell("F6").value = nfaDetails[0].Commodity;
    sheet.getCell("F7").value = nfaDetails[0].Version;
    sheet.getCell("F8").value = nfaDetails[0].LastModified;


    // --- Vendor Table ---
    const awardedVendors = getUniqueAwardedVendors(vendorDetails);
    const vendorTableData = awardedVendors.map((v) => ({
        Name: v.VendorName,
        "Awarded Vendor": "Yes",
    }));
    generateExcelTable(sheet, vendorTableData, "B10", "Vendor_Table");

    // --- Items Table ---
    const uniqueItemsMap = new Map();
    itemDetails.forEach((item) => {
        if (!uniqueItemsMap.has(item.Name)) {
            uniqueItemsMap.set(item.Name, { Item: item.Name, "Item Code": item.ItemCode, UOM: item.Uom });
        }
    });
    const uniqueItems = Array.from(uniqueItemsMap.values());
    const itemsStartRow = 10 + vendorTableData.length + 3;
    generateExcelTable(sheet, uniqueItems, `B${itemsStartRow}`, "Items_Table");

    // --- Vendor Comparison Tables (Horizontal) ---
    const groupedItems = itemDetails.reduce((acc, item) => {
        const code = item.ProposedVendorCode || "UNKNOWN_VENDOR";
        if (!acc[code]) acc[code] = [];
        acc[code].push(item);
        return acc;
    }, {});

    let startCol = "E"; // horizontal tables start
    const baseRow = 10;

    for (const [vendorCode, vendorItems] of Object.entries(groupedItems)) {
        // sort by round
        vendorItems.sort((a, b) => (a.round || 0) - (b.round || 0));

        // Get vendor info
        const vendorInfo = vendorDetails.find((v) => v.ProposedVendorCode === vendorCode) || {};

        startCol = createKeyValueTable(
            sheet,
            vendorInfo.VendorName,
            vendorItems,
            `${startCol}${baseRow}`,
            {
                "Awarded": vendorInfo.AwardedVendor,
                "Risk Score": vendorInfo.RiskScore ?? "",
            }
        );
    }

    // --- Save Excel ---
    const outputDir = path.join(__dirname, "../excel");
    fs.mkdirSync(outputDir, { recursive: true });
    const filePath = path.join(outputDir, `NFA_${NfaNumber}.xlsx`);
    await workbook.xlsx.writeFile(filePath);

    return filePath;
}

module.exports = { generateNfaExcel };

