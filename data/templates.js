/**
 * OopsWish - Template Catalog
 * 9 Templates: 3 Proposal (৳999), 3 Birthday (৳799), 3 Anniversary (৳899)
 */
const TEMPLATES_DATA = [
  // --- PROPOSAL (Primary Business Focus) ---
  {
    id: "prop-01",
    category: "proposal",
    name: "Shovakobi Special",
    nameBn: "সভাকবি স্পেশাল surprise",
    price: 999,
    isPopular: true,
    image: "assets/templates/proposal/proposal-01.jpg",
    demoUrl: "https://propose-01.o-opswish.workers.dev/",
    descriptionBn: "ইন্টারেক্টিভ ৩ডি স্টোরিটেলিং এবং লাভ লেটার রেসপন্স সিস্টেম।",
    descriptionEn: "Interactive 3D storytelling with responsive love proposal choice."
  },
  {
    id: "prop-02",
    category: "proposal",
    name: "Diptojol Special",
    nameBn: "ডিপজল স্পেশাল",
    price: 999,
    isPopular: true,
    image: "assets/templates/proposal/proposal-02.jpg",
    demoUrl: "https://propose-02.o-opswish.workers.dev/",
    descriptionBn: "স্মৃতিময় ছবি, রোমান্টিক অডিও ও চমকপ্রদ কনফেটি অ্যানিমেশন।",
    descriptionEn: "Memorable gallery, ambient romantic music, and confetti reveal."
  },
  {
    id: "prop-03",
    category: "proposal",
    name: "Secret Love",
    nameBn: "সিক্রেট লাভ",
    price: 999,
    isPopular: true,
    image: "assets/templates/proposal/proposal-03.jpg",
    demoUrl: "https://propose-03.o-opswish.workers.dev/",
    descriptionBn: "একটি ভার্চুয়াল লাভ জার্নি ও ইন্টার‍্যাক্টিভ 'Will You Be Mine?' ডায়লগ।",
    descriptionEn: "A magical virtual love path with interactive 'Yes/Think' response form."
  },

  // --- BIRTHDAY ---
  {
    id: "bday-01",
    category: "birthday",
    name: "Roast Special",
    nameBn: "রোস্ট স্পেশাল",
    price: 999,
    isPopular: false,
    image: "assets/templates/birthday/birthday-01.jpg",
    demoUrl: "https://birthday-01.oopswish.workers.dev/",
    descriptionBn: "মিউজিক, জন্মদিনের কাউন্টডাউন ও ছবি স্লাইডশো সহ সম্পূর্ণ উইশ।",
    descriptionEn: "Birthday countdown, melodic music player, and photo highlights."
  },
  {
    id: "bday-02",
    category: "birthday",
    name: "Confetti Dream",
    nameBn: "কনফেটি ড্রিম",
    price: 999,
    isPopular: false,
    image: "assets/templates/birthday/birthday-02.jpg",
    demoUrl: "https://birthday-02.oopswish.workers.dev/",
    descriptionBn: "স্পেশাল ভয়েস মেসেজ ও ভার্চুয়াল বার্থডে গিফট বক্স আনবক্সিং।",
    descriptionEn: "Personal audio notes and an interactive virtual unboxing experience."
  },
  {
    id: "bday-03",
    category: "birthday",
    name: "Golden Joy Memories",
    nameBn: "গোল্ডেন জয় মেমোরিজ",
    price: 999,
    isPopular: false,
    image: "assets/templates/birthday/birthday-03.jpg",
    demoUrl: "https://birthday-03.oopswish.workers.dev/",
    descriptionBn: "রঙিন অ্যানিমেশন এবং ব্যক্তিগত ভিডিও মেসেজ প্রেজেন্টেশন।",
    descriptionEn: "Vibrant animations featuring embedded video wishes."
  },

  // --- ANNIVERSARY ---
  {
    id: "anni-01",
    category: "anniversary",
    name: "The Love Vault",
    nameBn: "দ্য লাভ ভল্ট",
    price: 999,
    isPopular: false,
    image: "assets/templates/anniversary/anniversary-01.jpg",
    demoUrl: "https://aniversary-01.oo-pswish.workers.dev/",
    descriptionBn: "দাম্পত্য বা সম্পর্কের প্রতিটি স্মরণীয় মাইলস্টোনের টাইমলাইন।",
    descriptionEn: "An emotional anniversary relationship timeline with personal audio."
  },
  {
    id: "anni-02",
    category: "anniversary",
    name: "Timeless Together",
    nameBn: "টাইমলেস টুগেদার",
    price: 999,
    isPopular: false,
    image: "assets/templates/anniversary/anniversary-02.jpg",
    demoUrl: "https://aniversary-02.oo-pswish.workers.dev/",
    descriptionBn: "রোমান্টিক মেমোরি অ্যালবাম এবং ফ্রি প্রিন্ট-রেডি কাস্টম আর্ট।",
    descriptionEn: "Curated romantic photo memory book with matching printable art."
  },
  {
    id: "anni-03",
    category: "anniversary",
    name: "Eternal Bond",
    nameBn: "ইটারনাল বন্ড",
    price: 999,
    isPopular: false,
    image: "assets/templates/anniversary/anniversary-03.jpg",
    demoUrl: "https://aniversary-03.oo-pswish.workers.dev/",
    descriptionBn: "ভালোবাসার পূর্ণাঙ্গ গল্প ও ভবিষ্যৎ স্বপ্নের সুন্দর ভিজ্যুয়াল প্রকাশ।",
    descriptionEn: "Visual story of your love journey, accompanied by emotional melodies."
  }
];
