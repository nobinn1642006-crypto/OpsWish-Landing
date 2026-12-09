/**
 * OopsWish - Complete Bilingual Dictionary
 */
const TRANSLATIONS = {
  bn: {
    navHome: "হোম",
    navTemplates: "ডিজাইনসমূহ",
    navFeatures: "ফিচারসমূহ",
    navFrame: "ফ্রি ফ্রেম",
    navHowItWorks: "কীভাবে কাজ করে",
    navOrderNow: "অর্ডার করুন",

    heroBadge: "ডিজিটাল সারপ্রাইজ উপহার ♡",
    heroTitle: "কিছু অনুভূতি, শুধু বিশেষ একজনের জন্য। ♡",
    heroDesc: "ছবি, গান, ভিডিও ও নিজের মনের কথায় তৈরি করুন একটি ইউনিক Digital Surprise Website। প্রিয় মানুষের বিশেষ মুহূর্তকে করে তুলুন স্মরণীয়।",
    heroCtaTemplates: "ডিজাইনগুলো দেখুন",
    heroCtaDemo: "লাইভ ডেমো দেখুন",

    templatesTitle: "আপনার পছন্দের ডিজাইন বেছে নিন ♡",
    templatesSubtitle: "প্রতিটি ডিজাইনের লাইভ ডেমো দেখে সরাসরি অর্ডার করুন।",
    filterAll: "সবগুলো",
    filterProposal: "Proposal (প্রপোজাল)",
    filterBirthday: "Birthday (বার্থডে)",
    filterAnniversary: "Anniversary (অ্যানিভার্সারি)",
    popularBadge: "স্পেশাল কালেকশন ★",
    priceDiscountTag: "অফার",
    btnLiveDemo: "লাইভ ডেমো",
    btnOrderNow: "অর্ডার করুন",

    featuresTitle: "আপনার সারপ্রাইজে থাকবে বিশেষ কিছু মুহূর্ত ♡",
    featuresSubtitle: "শুধু একটি সাধারণ উইশ নয়, এটি একটি স্মরণীয় ডিজিটাল অনুভূতি।",

    framesTitle: "ফ্রি প্রিন্ট-রেডি ফ্রেম আর্ট কালেকশন",
    framesSubtitle: "প্রতিটি Customized Website-এর সাথে উপহার পাবেন একটি সুন্দর Personalized Print-Ready Frame Design, যা আপনি নিজেই প্রিন্ট করে রাখতে পারবেন।",
    freeFrameCenterText: "FREE FRAME",
    frameNoticeStrong: "বাস্তব প্রিন্টেড ফ্রেম অপশন:",
    frameNoticeText: "ডিজিটাল প্রিন্ট-রেডি আর্টটি সম্পূর্ণ ফ্রি। আপনি চাইলে OopsWish থেকে ৳৩৯৯ অতিরিক্ত মূল্যে ডেলিভারি সহ সরাসরি প্রিমিয়াম  ফ্রেমে প্রিন্ট করা কপি অর্ডার করতে পারবেন।",

    howItWorksTitle: "মাত্র ৩টি ধাপে আপনার সারপ্রাইজ তৈরি করুন",
    howItWorksSubtitle: "কোনো জটিলতা নেই, আমরা পুরো কাজটি সহজ করে দিয়েছি।",
    step1Title: "১. পছন্দের ডিজাইন বেছে নিন",
    step1Desc: "লাইভ ডেমো দেখে আপনার বাজেট ও পছন্দ অনুযায়ী সেরা টেমপ্লেটটি সিলেক্ট করুন।",
    step2Title: "২. তথ্য দিয়ে অর্ডার করুন",
    step2Desc: "আপনার নাম, হোয়াটসঅ্যাপ নম্বর এবং জিমেইল প্রদান করে অর্ডার সাবমিট করুন।",
    step3Title: "৩. আমরা যোগাযোগ করব",
    step3Desc: "আমরা ফোনে যোগাযোগ করে আপনার ছবি ও মেসেজ সংগ্রহ করে সারপ্রাইজটি বানিয়ে দেব।",

    // Modal / Order Form
    modalTitle: "সারপ্রাইজ অর্ডার কনফার্মেশন",
    lblCustomerName: "আপনার নাম",
    lblWhatsapp: "হোয়াটসঅ্যাপ অথবা ফোন নম্বর (বাংলাদেশ)",
    frameAddonLabel: "আমি প্রিন্টেড ও ফ্রেম করা কপি নিতে চাই <strong>(+৳৩৯৯ + Delivery Charge)</strong>",
    summaryTemplate: "নির্বাচিত ডিজাইন:",
    summaryCategory: "ক্যাটাগরি:",
    summaryBasePrice: "ওয়েবসাইটের মূল্য:",
    summaryFramePrice: "ফিজিক্যাল ফ্রেম:",
    summaryDelivery: "ডেলিভারি চার্জ:",
    deliveryPendingText: "পরবর্তীতে নিশ্চিত করা হবে",
    summaryTotal: "মোট মূল্য (ডেলিভারি ব্যতীত):",
    btnSubmitOrder: "অর্ডার কনফার্ম করুন ♡",
    submittingText: "অর্ডার জমা হচ্ছে...",
    modalClose: "বন্ধ করুন",

    // Success Screen
    successTitle: "আপনার অর্ডারটি সফলভাবে জমা হয়েছে! ♡",
    successMsg: "আমরা খুব শীঘ্রই আপনার সাথে ফোনে ও হোয়াটসঅ্যাপে যোগাযোগ করব।",
    orderIdLabel: "আপনার অর্ডার আইডি:",

    // Custom Reply Explainer
    replySectionTitle: "রেসিপিয়েন্ট কীভাবে প্রতিক্রিয়া জানাবেন?",
    replySectionDesc: "আপনার প্রিয় মানুষ সারপ্রাইজ ওয়েবসাইট দেখার পর সরাসরি 'Yes', 'Think' কিংবা নিজের অনুভূতি লিখে রিপ্লাই দিতে পারবেন, যা সরাসরি আপনার জিমেইলে চলে আসবে।",

    // Footer
    footerDesc: "OopsWish — ভালোবাসার মানুষের জন্য স্মরণীয় ডিজিটাল অনুভূতি ও উপহার তৈরির প্ল্যাটফর্ম।",
    copyrightText: "@ 2026 all copy rights reserved",

    // Extra UI strings
    documentTitle: "OopsWish — ভালোবাসা ছড়িয়ে দিন, আনন্দ ভাগ করে নিন ♡",
    placeholderName: "যেমন: তানভীর আহমেদ",
    placeholderWhatsapp: "01XXXXXXXXX",
    mockupInnerTitle: "A Special Proposal For You",
    mockupTag: "Interactive 3D Experience",
    emotionalBadge: "Emotional Feature",
    withWebsiteText: "With Website",
    footerConnectTitle: "Connect",
    modalDemoPreview: "🔍 Live Preview দেখুন",

    // Marketing consent banner
    consentTitle: "কুকি ও মার্কেটিং ট্র্যাকিং",
    consentText: "আমরা আপনার অর্ডার অভিজ্ঞতা উন্নত করতে এবং Meta-এর মাধ্যমে আমাদের বিজ্ঞাপন পরিমাপ করতে কুকি ব্যবহার করতে চাই। আপনি সম্মতি দিতে বা প্রত্যাখ্যাত করতে পারেন—অর্ডার করা যেকোনো সময় সম্ভব।",
    consentAccept: "সম্মতি দিন",
    consentReject: "প্রত্যাখ্যা করুন",
    consentSettings: "কুকি সেটিংস"
  },
  en: {
    navHome: "Home",
    navTemplates: "Templates",
    navFeatures: "Features",
    navFrame: "Free Frame",
    navHowItWorks: "How It Works",
    navOrderNow: "Order Now",

    heroBadge: "Digital Surprise Experiences ♡",
    heroTitle: "Some emotions are meant for someone truly special. ♡",
    heroDesc: "Create a unique Digital Surprise Website personalized with photos, songs, videos, and your deepest feelings. Make unforgettable memories for your loved ones.",
    heroCtaTemplates: "Explore Designs",
    heroCtaDemo: "Watch Live Demo",

    templatesTitle: "Choose Your Favorite Design ♡",
    templatesSubtitle: "Preview live deployed demos and submit your customized order directly.",
    filterAll: "All",
    filterProposal: "Proposal",
    filterBirthday: "Birthday",
    filterAnniversary: "Anniversary",
    popularBadge: "Special Collection ★",
    priceDiscountTag: "OFFER",
    btnLiveDemo: "Live Demo",
    btnOrderNow: "Order Now",

    featuresTitle: "Crafted With Magical Surprise Moments ♡",
    featuresSubtitle: "Not just a static wish, but an interactive emotional digital experience.",

    framesTitle: "Free Print-Ready Frame Art Collection",
    framesSubtitle: "Receive a complimentary personalized, high-resolution Print-Ready Frame Design with every customized website order.",
    freeFrameCenterText: "FREE FRAME",
    frameNoticeStrong: "Physical Frame Add-on:",
    frameNoticeText: "The print-ready digital artwork is 100% free with your website. Optionally, order a framed, physically delivered edition from OopsWish for +৳399 (courier charge extra).",

    howItWorksTitle: "Create Your Surprise in 3 Easy Steps",
    howItWorksSubtitle: "Seamless, fast, and completely hassle-free.",
    step1Title: "1. Choose Your Design",
    step1Desc: "Preview live demos and choose the design matching your occasion.",
    step2Title: "2. Submit Order Details",
    step2Desc: "Provide your name, WhatsApp number, and Gmail to place your order.",
    step3Title: "3. Direct Personal Contact",
    step3Desc: "Our team calls you directly to gather your memories, photos, and messages.",

    modalTitle: "Complete Your Surprise Order",
    lblCustomerName: "Your Full Name",
    lblWhatsapp: "WhatsApp or Phone Number (Bangladesh)",
    frameAddonLabel: "Include printed & physically framed version <strong>(+৳399 + Delivery Charge)</strong>",
    summaryTemplate: "Selected Design:",
    summaryCategory: "Category:",
    summaryBasePrice: "Website Price:",
    summaryFramePrice: "Physical Frame:",
    summaryDelivery: "Delivery Charge:",
    deliveryPendingText: "To be confirmed via phone",
    summaryTotal: "Subtotal (Excl. delivery):",
    btnSubmitOrder: "Confirm Order ♡",
    submittingText: "Submitting order...",
    modalClose: "Close",

    successTitle: "Your Order Was Submitted Successfully! ♡",
    successMsg: "Our team will contact you shortly via phone and WhatsApp.",
    orderIdLabel: "Your Order ID:",

    replySectionTitle: "How Will the Recipient Reply?",
    replySectionDesc: "Recipients can respond via interactive choices ('Yes', 'Think') or custom text directly from their surprise website, delivered safely to your Gmail.",

    footerDesc: "OopsWish — Turning heartfelt emotions into memorable digital and physical keepsakes.",
    copyrightText: "© 2026 OopsWish. All rights reserved. Made with love in Bangladesh.",

    // Extra UI strings
    documentTitle: "OopsWish — Spread Love, Share Happiness ♡",
    placeholderName: "e.g. Tanvir Ahmed",
    placeholderWhatsapp: "01XXXXXXXXX",
    mockupInnerTitle: "A Special Proposal For You",
    mockupTag: "Interactive 3D Experience",
    emotionalBadge: "Emotional Feature",
    withWebsiteText: "With Website",
    footerConnectTitle: "Connect",
    modalDemoPreview: "🔍 Open Live Preview",

    // Marketing consent banner
    consentTitle: "Cookies & marketing tracking",
    consentText: "We'd like to use cookies to improve your experience and measure our ads via Meta. You can accept or reject marketing tracking — ordering still works either way.",
    consentAccept: "Accept",
    consentReject: "Reject",
    consentSettings: "Cookie settings"
  }
};
