const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

/**
 * ===============================
 * MAIN FUNCTION: generateNfaPdf
 * ===============================
 */
async function generateNfaPdf(
    nfaDetails,
    nfaeventHistory,
    vendorDetails,
    nfavendorduedeligenceDetails,
    nfavendorduedeligenceDetailsgrade,
    nfavendoritemDetails,
    NfaworkflowHistory,
    nfacommentsHistory
) {
    try {
        if (!Array.isArray(nfaDetails) || nfaDetails.length === 0) {
            throw new Error('No NFA records found.');
        }

        // ===== Setup Output =====
        const outputDir = path.join(__dirname, '../pdfs');
        fs.mkdirSync(outputDir, { recursive: true });

        const fileName = `NFA_Report_${nfaDetails[0].NfaNumber}.pdf`;
        const filePath = path.join(outputDir, fileName);

        // ===== Create PDF Document =====
        const doc = new PDFDocument({
            size: 'A4',
            margins: { top: 50, bottom: 50, left: 40, right: 40 }
        });
        const writeStream = fs.createWriteStream(filePath);
        doc.pipe(writeStream);

        // ===== HEADER =====
        renderHeader(doc, nfaDetails[0]);

        // ===== NFA Event History =====
        renderTable(doc, nfaeventHistory, 'NFA Event History');

        // ===== Vendor Details Section =====
        if (Array.isArray(vendorDetails) && vendorDetails.length > 0) {
            vendorDetails.forEach((vendor) => renderVendorSection(doc, vendor, nfavendorduedeligenceDetails, nfavendorduedeligenceDetailsgrade, nfavendoritemDetails));
        }

        // ===== Workflow History =====
        if (Array.isArray(NfaworkflowHistory)) {
            renderTable(doc, NfaworkflowHistory, 'NFA Workflow History');
        }

        // ===== Comments History =====
        if (Array.isArray(nfacommentsHistory)) {
            renderTable(doc, nfacommentsHistory, 'NFA Comment History');
        }

        // ===== FOOTER =====
        addFooter(doc);
        doc.on('pageAdded', () => addFooter(doc));

        doc.end();
        await new Promise((resolve) => writeStream.on('finish', resolve));

        return { fileName, filePath };

    } catch (error) {
        console.error('Error generating PDF:', error);
        throw new Error('Failed to generate PDF');
    }
}

/**
 * ===============================
 * SECTION: Header Renderer
 * ===============================
 */
function renderHeader(doc, nfa) {
    const header = { ...nfa };
    delete header.LastModified;

    doc.fontSize(18).text('NFA Summary Report', { align: 'center' });
    doc.moveDown(1);
    doc.fontSize(12).text(`Generated on: ${new Date().toLocaleString()}`, { align: 'right' });
    doc.moveDown(1.5);
    doc.fontSize(14).font('Helvetica-Bold').text('NFA Details', { underline: true });
    doc.moveDown(0.5);
    const assignedHeader = {
        ProjectDescription: header.ProjectDescription,
        RfpNumber: header.RfpNumber,
        TaskId: header.TaskId,
        Version: header.Version,
        SubjectofProposalOROrder: header.SubjectofProposalOROrder,
        RfpPublishDate: header.RfpPublishDate,
        BaseLanguage: header.BaseLanguage,
        TargetSavings: header.TargetSavings,
        BaseLineSpend: header.BaseLineSpend,
        TimeTakenForFinalizationDASHInDAYS: header.TimeTakenForFinalizationDASHInDAYS,
        Commodity: header.Commodity,
        Origin: header.Origin,
        ProjectCurrencyORBaseCurrency: header.ProjectCurrencyORBaseCurrency,
        SBUUnitLocation: header.SBUUnitLocation,
        Regions: header.Regions,
        LastModified: header.LastModified,
        FinalProposedValue: header.FinalProposedValue,
        AuctionDone: header.AuctionDone,
        Departments: header.Departments,
        AnticipatedContractEffectiveDate: header.AnticipatedContractEffectiveDate,
        SavingsAchievedBtwInitialAndFinalQuote: header.SavingsAchievedBtwInitialAndFinalQuote,
        ApprovingPlant: header.ApprovingPlant,
        Owner: header.Owner,
    };


    renderKeyValueTable(doc, assignedHeader);
}

/**
 * ===============================
 * SECTION: Vendor Details Renderer
 * ===============================
 */
function renderVendorSection(doc, vendor, dueDetails, gradeDetails, itemDetails) {
    doc.addPage();
    doc.fontSize(16).fillColor('#000').font('Helvetica-Bold')
        .text(`Vendor Details - ${vendor.VendorName}`, { underline: true });
    doc.moveDown(0.5);
    // ====================================================================
    const CommercialAndPricingDetails = {
        PricingInBusinessPlanIfApplicable: vendor.PricingInBusinessPlanIfApplicable,
        NegotiationCommittee: vendor.NegotiationCommittee,
        ApproximateDutyAmountInINR: vendor.ApproximateDutyAmountInINR,
        VendorsLatestAvailableTurnover: vendor.VendorsLatestAvailableTurnover,
        PriceJustification: vendor.PriceJustification,
        LastPurchasePriceClpp: vendor.LastPurchasePriceClpp,
        MonthlyQuantity: vendor.MonthlyQuantity,
        TotalVendorSpendforCurrentFY: vendor.TotalVendorSpendforCurrentFY,
        RationaleIfNotL1: vendor.RationaleIfNotL1,
        ContractValueBasicValue: vendor.ContractValueBasicValue,
        TermsOfPaymentMilestoneOnwhichPaymentWillBemade: vendor.TermsOfPaymentMilestoneOnwhichPaymentWillBemade,
        RationalForNotDoingAuction: vendor.RationalForNotDoingAuction,
        Budget: vendor.Budget,
        ProductServiceDescriptionBackground: vendor.ProductServiceDescriptionBackground,
        IsAnyNewInitiativeBestpractices: vendor.IsAnyNewInitiativeBestpractices,
        AmendmentValueTotalNfaAmount: vendor.AmendmentValueTotalNfaAmount,

    };

    doc.fontSize(12)
        .fillColor('#000000')
        .font('Helvetica-Bold')
        .text('Commercial & Pricing Details', 50, doc.y + 10, { underline: true }); // 50 = left margin
    doc.moveDown(0.5);
    renderKeyValueTable(doc, CommercialAndPricingDetails);
    // =========================================================================
    const ApprovelsDependenciesCompliances = {
        AmendmentInExistingPoArcContract: vendor.AmendmentInExistingPoArcContract,
        IsThereAnyImportSupplyUnderThisProposal: vendor.IsThereAnyImportSupplyUnderThisProposal,
        RationalForAwardingContractToDependentPartner: vendor.RationalForAwardingContractToDependentPartner,
        OrderTypePartiesContactedAndTechnicallyAccepted: vendor.OrderTypePartiesContactedAndTechnicallyAccepted,
        DeviationsfromGroupPhilosophyCardinalRules: vendor.DeviationsfromGroupPhilosophyCardinalRules,
        ReasonForPostFactoNFAIfApplicable: vendor.ReasonForPostFactoNFAIfApplicable,
        FTAEPCGAnyOtherBenefitAvailedForDutySaving: vendor.FTAEPCGAnyOtherBenefitAvailedForDutySaving,
        InternalSLAsKPIsForTheContract: vendor.InternalSLAsKPIsForTheContract,
        ListOfDeviation: vendor.ListOfDeviation,
        IsVendorDependency: vendor.IsVendorDependency,
        ContractPeriod: vendor.ContractPeriod,

    };
    doc.fontSize(12)
        .fillColor('#000000')
        .font('Helvetica-Bold')
        .text('Approvals, Dependencies & Compliance', 50, doc.y + 10, { underline: true }); // 50 = left margin
    doc.moveDown(0.5);
    renderKeyValueTable(doc, ApprovelsDependenciesCompliances);

    // =================================================================
    const TermsPenaltiesAndLegalConditions = {
        PenaltyClauseForQuality: vendor.PenaltyClauseForQuality,
        LiquidatedDamages: vendor.LiquidatedDamages,
        PbgAndSdClause: vendor.PbgAndSdClause,
        HrClearanceCertificates: vendor.HrClearanceCertificates,
        PenaltyCriteria: vendor.PenaltyCriteria,
        LiquidatedDamagesClause: vendor.LiquidatedDamagesClause,
        OtherKeyTerms: vendor.OtherKeyTerms,
        JobClearanceCertificates: vendor.JobClearanceCertificates,
        PackingForwarding: vendor.PackingForwarding,
        PbgAndSd: vendor.PbgAndSd,
        DeliveryLeadTime: vendor.DeliveryLeadTime,
        Insurance: vendor.Insurance,

    };


    doc.fontSize(12)
        .fillColor('#000000')
        .font('Helvetica-Bold')
        .text('Terms, Penalties & Legal Conditions', 50, doc.y + 10, { underline: true }); // 50 = left margin
    doc.moveDown(0.5);
    renderKeyValueTable(doc, TermsPenaltiesAndLegalConditions);

    // =====================================================================
    // delete vendor.round;
    // renderKeyValueTable(doc, vendor);

    // === Find Due Diligence data ===
    const matchedDue = dueDetails.find(d => d.ProposedVendorCode === vendor.ProposedVendorCode) || {};
    const matchedGrades = gradeDetails.filter(g => g.ProposedVendorCode === vendor.ProposedVendorCode).map(({ ID, NfaNumber, ProposedVendorCode, round, ...rest }) => rest);

    const { RiskScore, RiskGrade, Description, round, ...restDue } = matchedDue;
    const riskMatrix = { RiskScore, RiskGrade, Description };

    // === Render Due Diligence ===
    doc.addPage();
    doc.fontSize(14).font('Helvetica-Bold').text(`Due Diligence Details - ${vendor.VendorName}`, { underline: true });
    doc.moveDown(0.5);

    renderKeyValueTable(doc, restDue);

    // === Render Risk Matrix ===
    doc.fontSize(12)
        .fillColor('#000000')
        .font('Helvetica-Bold')
        .text('Risk Matrix', 50, doc.y + 10, { underline: true }); // 50 = left margin
    doc.moveDown(0.5);
    renderKeyValueTable(doc, riskMatrix);

    // === Render Grade RX Table ===
    renderTable(doc, matchedGrades, 'Grade RX');

    // === Render Item Details ===
    const vendorItems = itemDetails
        .filter(item => item.ProposedVendorCode === vendor.ProposedVendorCode)
        .map(({ ProposedVendorCode, ...rest }) => rest)
        .sort((a, b) => {
            const nameA = a.Name?.toLowerCase() || '';
            const nameB = b.Name?.toLowerCase() || '';
            if (nameA < nameB) return -1;
            if (nameA > nameB) return 1;
            return (a.round || 0) - (b.round || 0);
        });

    renderTable(doc, vendorItems, 'Item Details');
}

/**
 * ===============================
 * SECTION: Render Key-Value Table
 * ===============================
 */
function renderKeyValueTable(doc, obj) {
    const keyColor = '#003366';
    const fontSize = 10;

    const marginLeft = 50;
    const keyWidth = 80;
    const valueWidth = 120;
    const colGap = 30;
    const bottomMargin = 80;

    const col1X = marginLeft;
    const col2X = col1X + keyWidth + valueWidth + colGap;
    const entries = Object.entries(obj);

    for (let i = 0; i < entries.length; i += 2) {
        const entry1 = entries[i];
        const entry2 = entries[i + 1];

        const key1 = formatKey(entry1[0]) + ':';
        const val1 = formatValue(entry1[1]);
        const key2 = entry2 ? formatKey(entry2[0]) + ':' : '';
        const val2 = entry2 ? formatValue(entry2[1]) : '';

        const col1Height = getTextHeight(doc, key1, val1, fontSize, keyWidth, valueWidth);
        const col2Height = entry2 ? getTextHeight(doc, key2, val2, fontSize, keyWidth, valueWidth) : 0;
        const rowHeight = Math.max(col1Height, col2Height);

        if (doc.y + rowHeight > doc.page.height - bottomMargin) doc.addPage();

        const y = doc.y;
        doc.font('Helvetica-Bold').fontSize(fontSize).fillColor(keyColor).text(key1, col1X, y, { width: keyWidth });
        doc.font('Helvetica').fontSize(fontSize).fillColor('black').text(val1, col1X + keyWidth, y, { width: valueWidth });

        if (entry2) {
            doc.font('Helvetica-Bold').fontSize(fontSize).fillColor(keyColor).text(key2, col2X, y, { width: keyWidth });
            doc.font('Helvetica').fontSize(fontSize).fillColor('black').text(val2, col2X + keyWidth, y, { width: valueWidth });
        }

        doc.y = y + rowHeight + 8;
    }
    doc.moveDown(0.5);
}

// ===== Helper functions for Key-Value Table =====
function formatKey(key) {
    return (key || '').replace(/([A-Z]+)/g, ' $1').replace(/_/g, ' ').trim();
}
function formatValue(value) {
    return value == null ? '' : String(value).trim();
}
function getTextHeight(doc, key, value, fontSize, keyWidth, valueWidth) {
    doc.font('Helvetica-Bold').fontSize(fontSize);
    const keyH = doc.heightOfString(key, { width: keyWidth });
    doc.font('Helvetica').fontSize(fontSize);
    const valH = doc.heightOfString(value, { width: valueWidth });
    return Math.max(keyH, valH);
}

/**
 * ===============================
 * SECTION: Render Generic Table
 * ===============================
 */
function renderTable(doc, data, title) {
    // Start on a new page and title
    if (title !== "Grade RX") {
        doc.addPage();
        doc.moveDown(1);
        doc.fontSize(14).font('Helvetica-Bold').fillColor('#000').text(title, { underline: true });
        doc.moveDown(0.5);
    } else {

        doc.moveDown(1);
        doc.fontSize(14).font('Helvetica-Bold').fillColor('#000').text(title, 50, doc.y + 10, { underline: true });
        doc.moveDown(0.5);
    }
    // .text('Terms, Penalties & Legal Conditions', 50, doc.y + 10, { underline: true });
    if (!Array.isArray(data) || data.length === 0) {
        doc.fontSize(10).fillColor('gray').text(`No ${title.toLowerCase()} data found.`).moveDown(1);
        return;
    }

    const headers = Object.keys(data[0]);
    const usableWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const colWidth = usableWidth / headers.length;
    const startX = doc.page.margins.left;
    const padding = 6; // padding inside each cell
    const bottomMargin = doc.page.margins.bottom + 40;

    // Helper to measure required height for some text with a given font settings and width
    function measureHeight(text, fontName = 'Helvetica', fontSize = 9, width = colWidth - padding * 2) {
        doc.font(fontName).fontSize(fontSize);
        return doc.heightOfString(String(text ?? ''), { width });
    }

    // ===== Header: measure header height =====
    const headerFont = 'Helvetica-Bold';
    const headerFontSize = 10;
    const headerHeights = headers.map(h => measureHeight(h.replace(/([A-Z])/g, ' $1').trim(), headerFont, headerFontSize));
    const headerHeight = Math.max(...headerHeights) + padding * 2;

    // Draw header row
    let y = doc.y;
    headers.forEach((header, i) => {
        const x = startX + i * colWidth;
        // draw header cell (background + border)
        doc.rect(x, y, colWidth, headerHeight).fillAndStroke('#f2f2f2', '#000');
        // header text
        doc.fillColor('#000').font(headerFont).fontSize(headerFontSize).text(
            header.replace(/([A-Z])/g, ' $1').trim(),
            x + padding,
            y + padding,
            { width: colWidth - padding * 2, align: 'center' }
        );
    });
    y += headerHeight;

    // ===== Data rows =====
    const rowFont = 'Helvetica';
    const rowFontSize = 9;

    data.forEach((row, rowIndex) => {
        // build array of cell heights for this row
        const cellHeights = headers.map((header) => {
            let val = row[header];
            if (val === null || val === undefined) val = '';
            // format numbers/dates for display consistency
            if (typeof val === 'number') {
                // show two decimals for floats else integer formatting
                val = Number.isInteger(val) ? val.toLocaleString('en-IN') : Number(val.toFixed(2)).toLocaleString('en-IN');
            }
            if (header.toLowerCase().includes('date') && val) {
                const dateVal = new Date(val);
                val = isNaN(dateVal) ? val : dateVal.toLocaleDateString('en-IN');
            }
            return measureHeight(String(val), rowFont, rowFontSize);
        });

        // Determine row height: max cell height + vertical paddings
        const maxCellHeight = Math.max(...cellHeights, rowFontSize);
        const rowHeight = Math.max(22, Math.ceil(maxCellHeight) + padding * 2); // ensure minimal height

        // If row doesn't fit on page, add a new page before drawing it
        if (y + rowHeight > doc.page.height - bottomMargin) {
            doc.addPage();
            y = doc.page.margins.top;
            // redraw headers on new page for readability
            headers.forEach((header, i) => {
                const x = startX + i * colWidth;
                doc.rect(x, y, colWidth, headerHeight).fillAndStroke('#f2f2f2', '#000');
                doc.fillColor('#000').font(headerFont).fontSize(headerFontSize).text(
                    header.replace(/([A-Z])/g, ' $1').trim(),
                    x + padding,
                    y + padding,
                    { width: colWidth - padding * 2, align: 'center' }
                );
            });
            y += headerHeight;
        }

        // Draw each cell (alternating background for rows optional)
        headers.forEach((header, i) => {
            const x = startX + i * colWidth;
            let val = row[header];
            if (val === null || val === undefined) val = '';

            if (typeof val === 'number') {
                val = Number.isInteger(val) ? val.toLocaleString('en-IN') : Number(val.toFixed(2)).toLocaleString('en-IN');
            }
            if (header.toLowerCase().includes('date') && val) {
                const dateVal = new Date(val);
                val = isNaN(dateVal) ? val : dateVal.toLocaleDateString('en-IN');
            }

            // optional alternating shading
            const bg = rowIndex % 2 === 0 ? '#ffffff' : '#fbfbfb';
            doc.rect(x, y, colWidth, rowHeight).fillAndStroke(bg, '#aaa');

            // choose alignment: numbers right, dates center, others left
            let align = 'center';
            //   if (typeof row[header] === 'number') align = 'right';
            //   if (header.toLowerCase().includes('date')) align = 'center';

            doc.fillColor('#000').font(rowFont).fontSize(rowFontSize).text(
                String(val),
                x + padding,
                y + padding,
                { width: colWidth - padding * 2, align }
            );
        });

        // advance y
        y += rowHeight;
    });

    // small gap after table
    doc.moveTo(startX, y).strokeColor('#fff');
    doc.moveDown(0.5);
}

/**
 * ===============================
 * SECTION: Footer
 * ===============================
 */
function addFooter(doc) {
    const footerText = 'Auto-generated CAP PDF Report — Confidential';
    doc.fontSize(10).fillColor('gray').text(footerText, 40, doc.page.height - 50, {
        align: 'center',
        width: doc.page.width - 80
    });
}

module.exports = { generateNfaPdf };
