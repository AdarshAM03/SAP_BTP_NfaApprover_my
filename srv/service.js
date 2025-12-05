const cds = require('@sap/cds');
const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');
const { generateNfaPdf } = require('./pdf_utils');
const { generateNfaExcel } = require('./excel_utils');
module.exports = cds.service.impl(async function () {
   let {
      RulesLevels,
      Approvers,
      NfaDetails,
      NfaVendorData,
      NfaEventHistory,
      NfaVendorItemsDetails,
      NfaVendorDueDeligenceDetails,
      NfaVendorDueDeligenceDetailsGrade,
      NfaWorkflowHistory,
      NfaCommentsHistory,
      RulesApprovers
   } = this.entities;

   this.before('CREATE', 'RulesLevels.drafts', async (req) => { // sevice name
      const result = await SELECT.one
         .from(RulesLevels.drafts)
         .columns('max(level) as maxLevel');

      const nextLevel = result?.maxLevel ? result.maxLevel + 1 : 1

      req.data.level = nextLevel;
      return req;
   })

   this.on('DELETE', 'RulesLevels.drafts', async (req) => {
      const { ruleName, level } = req.data   // keys come from the request

      if (!ruleName || !level) return

      const tx = cds.transaction(req)

      // Step 1: actually delete the row
      await tx.run(
         DELETE.from(RulesLevels.drafts).where({ ruleName, level })
      )

      // Shift all higher levels down by 1
      await tx.run(
         UPDATE(RulesLevels.drafts)
            .set({ level: { '-=': 1 } })       // decrement by 1
            .where({ ruleName, level: { '>': level } })
      )
      console.log()
   })

   this.on('CREATE', 'RulesApprovers.drafts', async (req, next) => {
      debugger
      var selectedData = await SELECT.from(RulesApprovers.drafts).where({ ruleName: req.data.ruleName, level: req.data.level, EmployeeID: req.data.EmployeeID })
      console.log('selectedData', selectedData);
      if (selectedData.length > 0) {
         console.log('enter')
         req.error(400, `Entry already exists for rule: ${req.data.ruleName}, level: ${req.data.level}, employee: ${req.data.EmployeeID}`);

      }
      else {
         return next();
      }

   })


   this.after('CREATE', 'RulesApprovers.drafts', async (data, req) => {
      debugger
      const empId = req.data.EmployeeID;
      const query = await SELECT.one.from(Approvers).where({ EmployeeID: empId });
      console.log('varAAAAAAAAAAAAA', query);
      let updatedValue;
      let ruleApproversDb = await SELECT.from(RulesApprovers.drafts).where({ EmployeeID: query.EmployeeID, EmployeeName: query.EmployeeName, ruleName: req.data.ruleName })
      // if (ruleApproversDb.length !== 0) {
      updatedValue = await UPDATE(RulesApprovers.drafts).set({ EmployeeName: query.EmployeeName }).where({ EmployeeID: query.EmployeeID, ruleName: req.data.ruleName });
      // }

      console.log('varBBBBBBBBBBBB', updatedValue);
      // req.data.EmployeeName = query.EmployeeName;
      return req;
   })

   this.on("generatePDF", async (req) => {
      const NfaNumber = req.data.DocId;


      //  NfaDetails ---
      const nfaDetails = await SELECT.from(NfaDetails).where({ NfaNumber });
      console.log("NfaDetails selected for", NfaNumber);

      const nfaeventHistory = await SELECT.from(NfaEventHistory).where({ NfaNumber });
      const cleanednfaeventHistory = nfaeventHistory.map(
         ({ idd, round, EventNo, Number, Date, NumberOfVendorsParticipated, L1AmountObtained, AuctionDetails }) => ({
            Vendor: idd,
            round,
            EventNo,
            Number,
            Date,
            "No.Particpated": NumberOfVendorsParticipated,
            "L1.Obt.Amt": L1AmountObtained,  // renamed here
            "Auct.Details": AuctionDetails
         })
      );

      console.log("nfaeventHistory selected for", NfaNumber);

      //  NfaVendorData
      const nfavendorDetails = await SELECT.from(NfaVendorData).where({ NfaNumber });

      // filtering unique vendors
      const filteredVendors = Object.values(
         nfavendorDetails.reduce((acc, curr) => {
            const name = curr.VendorName;
            // If no entry yet or this one has higher Round, store it
            if (!acc[name] || curr.Round > acc[name].Round) {
               acc[name] = curr;
            }
            return acc;
         }, {})
      );

      console.log("NfaVendorData selected for", NfaNumber);

      // NfaVendorItemsDetails
      const nfavendoritemDetails = await SELECT.from(NfaVendorItemsDetails).where({ NfaNumber });

      const cleanedItems = nfavendoritemDetails.map(({ UnitPrice, Rank, Name, Quantity, ProposedVendorCode, round }) => ({
         Name,
         UnitPrice,
         Rank,
         Quantity,
         ProposedVendorCode,
         round
      }));

      console.log("NfaVendorItemsDetails selected for", NfaNumber);

      // NfaVendorDueDeligenceDetails
      const nfavendorduedeligenceDetails = await SELECT.from(NfaVendorDueDeligenceDetails).where({ NfaNumber });
      console.log("NfaVendorDueDeligenceDetails selected for", NfaNumber);

      // NfaVendorDueDeligenceDetailsGrade
      const nfavendorduedeligenceDetailsgrade = await SELECT.from(NfaVendorDueDeligenceDetailsGrade).where({ NfaNumber });
      console.log("NfaVendorDueDeligenceDetailsGrade selected for", NfaNumber);



      // NfaWorkflowHistory
      const nfaworkflowHistory = await SELECT.from(NfaWorkflowHistory).where({ NfaNumber });
      const cleanedworkflowHistory = nfaworkflowHistory.map(({ EmployeeID, EmployeeName, level, Status, ApprovedBy, DaysTaken, BeginDateAndTime, EndDateAndTime }) => ({
         EmployeeID, EmployeeName, level, Status, ApprovedBy, DaysTaken, "Beg.dt&tm": BeginDateAndTime, "End.dt&tm": EndDateAndTime
      }));
      console.log("NfaWorkflowHistory selected for", NfaNumber);

      // NfaCommentsHistory
      const nfacommentsHistory = await SELECT.from(NfaCommentsHistory).where({ NfaNumber });
      const cleanedcommentsHistory = nfacommentsHistory.map(({ User, Comments, Status }) => ({
         User, Comments, Status
      }));
      console.log("NfaCommentsHistory selected for", NfaNumber);
      if (!nfaDetails) {
         return req.error(400, 'nfaDetails not found');
      }

      try {
         const result = await generateNfaPdf(nfaDetails, cleanednfaeventHistory, filteredVendors, nfavendorduedeligenceDetails, nfavendorduedeligenceDetailsgrade, cleanedItems, cleanedworkflowHistory, cleanedcommentsHistory);

         // Optional: return file path
         return result;

         // Or, to download PDF directly:
         // const fs = require('fs');
         // res.setHeader('Content-Disposition', `attachment; filename=NFA_Report.pdf`);
         // res.setHeader('Content-Type', 'application/pdf');
         // fs.createReadStream(result.filePath).pipe(res);

      } catch (error) {
         return req.error(500, 'Failed to generate PDF');
      }


   });

   this.on("generateExcel", async (req) => {
      try {
         const NfaNumber = req.data.DocId;
         if (!NfaNumber) return req.error(400, "Missing NFA Number");

         // --- Fetch NFA Details ---
         const nfaDetails = await SELECT.from(NfaDetails).where({ NfaNumber });

         // --- Fetch Vendor Data ---
         const vendorData = await SELECT.from(NfaVendorData).where({ NfaNumber });
         // const filteredVendors = Object.values(
         //    vendorData.reduce((acc, curr) => {
         //       const name = curr.VendorName;
         //       if (!acc[name] || curr.Round > acc[name].Round) acc[name] = curr;
         //       return acc;
         //    }, {})
         // );

         // NfaVendorDueDeligenceDetails
         const nfavendorduedeligenceDetails = await SELECT.from(NfaVendorDueDeligenceDetails).where({ NfaNumber });
         console.log("NfaVendorDueDeligenceDetails selected for", NfaNumber);
         for (let i = 0; i < vendorData.length; i++) {
            const matched = nfavendorduedeligenceDetails.find(
               (item) => item.ProposedVendorCode === vendorData[i].ProposedVendorCode
            );
            vendorData[i].RiskScore = matched ? matched.RiskScore  : null; // assign only the risk property
         }


         // --- Fetch Vendor Item Details ---
         const itemDetails = await SELECT.from(NfaVendorItemsDetails).where({ NfaNumber });


         // --- Generate Excel Buffer ---
         // Generate Excel
         const filePath = await generateNfaExcel({ nfaDetails, vendorDetails: vendorData, itemDetails }, NfaNumber);


         console.log(`✅ Excel generated: ${filePath}`);

         // Return path or success message
         return `Excel generated successfully: ${filePath}`;
      } catch (err) {
         console.error("❌ Error generating Excel:", err);
         req.error(500, `Excel generation failed: ${err.message}`);
      }
   });
})