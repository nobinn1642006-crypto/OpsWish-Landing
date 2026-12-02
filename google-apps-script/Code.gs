/**
 * OopsWish - Backend Order Processing Google Apps Script
 * Connects to Google Sheets and sends dual Gmail notifications (Owner & Customer).
 */

// 1. CONFIGURATION: Set your business owner notification email here
const OWNER_EMAIL = "nobinn1642006@gmail.com";
const BRAND_NAME = "OopsWish";

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000); // Prevent duplicate race conditions
    
    const contents = Utilities.newBlob(e.postData.getDataAsString()).getDataAsString();
    const data = JSON.parse(contents);

    // Validate essential fields (customerEmail is optional — collected via phone later)
    if (!data.customerName || !data.whatsappNumber || !data.templateId) {
      return ContentService.createTextOutput(JSON.stringify({
        status: "error",
        message: "Missing required fields"
      })).setMimeType(ContentService.MimeType.JSON);
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName("Orders");
    
    // Create sheet and header if missing
    if (!sheet) {
      sheet = ss.insertSheet("Orders");
      sheet.appendRow([
        "Order ID",
        "Submission Date",
        "Customer Name",
        "WhatsApp Number",
        "Customer Gmail",
        "Category",
        "Template ID",
        "Template Name",
        "Template Price",
        "Demo URL",
        "Physical Frame Selected",
        "Physical Frame Price",
        "Delivery Charge",
        "Total Before Delivery",
        "Expected Delivery Date",
        "Order Status"
      ]);
      sheet.setFrozenRows(1);
    }

    // Generate unique Order ID (e.g. OW-84920)
    const randomSuffix = Math.floor(10000 + Math.random() * 90000);
    const orderId = "OW-" + randomSuffix;
    const now = new Date();
    const formattedDate = Utilities.formatDate(now, "Asia/Dhaka", "yyyy-MM-dd HH:mm:ss");

    // Save Row in exact required column sequence
    sheet.appendRow([
      orderId,
      formattedDate,
      data.customerName,
      "'" + data.whatsappNumber,
      data.customerEmail || "Not provided",
      data.category,
      data.templateId,
      data.templateName,
      data.templatePrice,
      data.demoUrl,
      data.physicalFrameSelected,
      data.physicalFramePrice,
      data.deliveryCharge || "Pending",
      data.totalBeforeDelivery,
      data.deliveryDate || "Not provided",
      "Pending"
    ]);

    // Send notifications
    sendOwnerEmailNotification(orderId, data, formattedDate);
    if (data.customerEmail) {
      sendCustomerConfirmationEmail(orderId, data);
    }

    return ContentService.createTextOutput(JSON.stringify({
      status: "success",
      orderId: orderId
    })).setMimeType(ContentService.MimeType.JSON);

  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({
      status: "error",
      message: error.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Sends notification to OopsWish Business Owner
 */
function sendOwnerEmailNotification(orderId, data, dateStr) {
  const subject = `[New Order] ${orderId} - ${data.templateName} (${data.customerName})`;
  const body = `
    <h2>🎉 New OopsWish Order Received!</h2>
    <p><strong>Order ID:</strong> ${orderId}</p>
    <p><strong>Date:</strong> ${dateStr}</p>
    <hr/>
    <h3>Customer Information</h3>
    <p><strong>Name:</strong> ${data.customerName}</p>
    <p><strong>WhatsApp:</strong> <a href="https://wa.me/${data.whatsappNumber.replace(/[^0-9]/g, '')}">${data.whatsappNumber}</a></p>
    <p><strong>Gmail:</strong> ${data.customerEmail || "Not provided"}</p>
    <p><strong>Expected Delivery:</strong> ${data.deliveryDate || "Not provided"}</p>
    <hr/>
    <h3>Template Details</h3>
    <p><strong>Category:</strong> ${data.category}</p>
    <p><strong>Template:</strong> ${data.templateName} (${data.templateId})</p>
    <p><strong>Template Price:</strong> ৳${data.templatePrice}</p>
    <p><strong>Demo:</strong> ${data.demoUrl}</p>
    <p><strong>Physical Frame Option:</strong> ${data.physicalFrameSelected} (৳${data.physicalFramePrice})</p>
    <p><strong>Subtotal (Before Delivery):</strong> ৳${data.totalBeforeDelivery}</p>
    <p><strong>Delivery Charge:</strong> Pending customer location confirmation.</p>
  `;
  GmailApp.sendEmail(OWNER_EMAIL, subject, "", { htmlBody: body });
}

/**
 * Sends confirmation email to the Customer
 */
function sendCustomerConfirmationEmail(orderId, data) {
  const subject = `আপনার OopsWish অর্ডার কনফার্মেশন ♡ [${orderId}]`;
  const body = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #FCE7F3; border-radius: 10px; background-color: #FFF8F2;">
      <h2 style="color: #881337; text-align: center;">OopsWish — Spread Love, Share Happiness ♡</h2>
      <p>প্রিয় <strong>${data.customerName}</strong>,</p>
      <p>আপনার সারপ্রাইজ ওয়েবসাইটের অর্ডারটি সফলভাবে জমা হয়েছে! আমাদের টিম খুব শীঘ্রই আপনার সাথে ফোনে যোগাযোগ করে ছবি ও তথ্যাদি সংগ্রহ করবে।</p>
      
      <div style="background: #FFFFFF; padding: 15px; border-radius: 8px; margin: 20px 0; border: 1px solid #FDA4AF;">
        <h4 style="margin-top: 0; color: #1E1B4B;">অর্ডার বিবরণী (${orderId})</h4>
        <p><strong>নির্বাচিত ডিজাইন:</strong> ${data.templateName} (${data.category.toUpperCase()})</p>
        <p><strong>ওয়েবসাইটের মূল্য:</strong> ৳${data.templatePrice}</p>
        <p><strong>ফিজিক্যাল ফ্রেম এড-অন:</strong> ${data.physicalFrameSelected === "Yes" ? "হ্যাঁ (+৳399)" : "না (ফ্রি ডিজিটাল কপি অন্তর্ভুক্ত)"}</p>
        <p><strong>মোট মূল্য (ডেলিভারি ব্যতীত):</strong> ৳${data.totalBeforeDelivery}</p>
        <p style="font-size: 13px; color: #78350F;">* ডেলিভারি চার্জ আপনার লোকেশন ও কুরিয়ার সার্ভিসের ভিত্তিতে ফোনে নিশ্চিত করা হবে।</p>
      </div>

      <p>যেকোনো প্রয়োজনে আমাদের সরাসরি হোয়াটসঅ্যাপে মেসেজ করতে পারেন: <a href="https://wa.me/8801569136184">+880 1569-136184</a></p>
      <p style="text-align: center; color: #881337; margin-top: 25px;">ভালোবাসায়,<br/><strong>OopsWish Team</strong></p>
    </div>
  `;
  GmailApp.sendEmail(data.customerEmail, subject, "", { htmlBody: body });
}
