import type { LanguageCode } from './types';

export interface LanguageOption {
  code: LanguageCode;
  label: string;
  nativeLabel: string;
  displayLabel: string;
  speechLocale: string;
  fallbackSpeechLocale?: string;
  sampleGreeting: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    code: 'english',
    label: 'English',
    nativeLabel: 'English',
    displayLabel: 'English — English',
    speechLocale: 'en-IN',
    sampleGreeting: 'Namaste! What would you like to do in your shop today?',
  },
  {
    code: 'hindi',
    label: 'Hindi',
    nativeLabel: 'हिंदी',
    displayLabel: 'हिंदी — Hindi',
    speechLocale: 'hi-IN',
    sampleGreeting: 'नमस्ते! आज दुकान में क्या करना है?',
  },
  {
    code: 'kannada',
    label: 'Kannada',
    nativeLabel: 'ಕನ್ನಡ',
    displayLabel: 'ಕನ್ನಡ — Kannada',
    speechLocale: 'kn-IN',
    sampleGreeting: 'ನಮಸ್ತೆ! ಇಂದು ಅಂಗಡಿಯಲ್ಲಿ ಏನು ಮಾಡಬೇಕು?',
  },
  {
    code: 'bengali',
    label: 'Bengali',
    nativeLabel: 'বাংলা',
    displayLabel: 'বাংলা — Bengali',
    speechLocale: 'bn-IN',
    sampleGreeting: 'নমস্কার! আজ দোকানে কী করতে চান?',
  },
  {
    code: 'tamil',
    label: 'Tamil',
    nativeLabel: 'தமிழ்',
    displayLabel: 'தமிழ் — Tamil',
    speechLocale: 'ta-IN',
    sampleGreeting: 'வணக்கம்! இன்று கடையில் என்ன செய்ய வேண்டும்?',
  },
  {
    code: 'telugu',
    label: 'Telugu',
    nativeLabel: 'తెలుగు',
    displayLabel: 'తెలుగు — Telugu',
    speechLocale: 'te-IN',
    sampleGreeting: 'నమస్తే! ఈరోజు దుకాణంలో ఏం చేయాలి?',
  },
  {
    code: 'hinglish',
    label: 'Hinglish',
    nativeLabel: 'Hinglish',
    displayLabel: 'Hinglish — Hindi + English',
    speechLocale: 'hi-IN',
    fallbackSpeechLocale: 'en-IN',
    sampleGreeting: 'Namaste! Aaj dukaan mein kya karna hai?',
  },
];

export interface CopyBundle {
  homeGreeting: string;
  micIdle: string;
  micListening: string;
  micProcessing: string;
  micConfirm: string;
  micSuccess: string;
  startSpeaking: string;
  stopListening: string;
  retryBtn: string;
  youSaidLabel: string;
  liveTranscriptLabel: string;
  voiceOn: string;
  voiceMuted: string;
  languageSelectorLabel: string;
  states: {
    ready: string;
    listening: string;
    processing: string;
    confirming: string;
    saved: string;
  };
  confirmYes: string;
  confirmNo: string;
  saveBtn: string;
  cancelBtn: string;
  savingLabel: string;
  editRecordTitle: string;
  itemLabel: string;
  quantityLabel: string;
  priceLabel: string;
  customerLabel: string;
  rupeesLabel: string;
  viewConfirmBtn: string;
  speakAgainBtn: string;
  continueBtn: string;
  skipBtn: string;
  backBtn: string;
  newVoiceBtn: string;
  viewRecordsBtn: string;
  trySayingLabel: string;
  suggestions: [string, string, string];
  shortcuts: {
    sales: string;
    salesSub: string;
    stock: string;
    stockSub: string;
    credit: string;
    creditSub: string;
    summary: string;
    summarySub: string;
  };
  shortcutSamples: {
    sales: string;
    salesPrompt: string;
    stock: string;
    stockPrompt: string;
    credit: string;
    creditPrompt: string;
    summaryQuery: string;
    addProductPrefill: string;
  };
  homeSummary: {
    title: string;
    viewAll: string;
    todaySales: string;
    salesSavedCount: (count: number) => string;
    totalCredit: string;
    customersCount: (count: number) => string;
    shopStock: string;
    allStock: (count: number) => string;
    offlinePending: (count: number) => string;
    demoBanner: string;
    noPrice: string;
    creditLabel: string;
    paymentLabel: string;
    addStockQtyLabel: string;
    unitPriceLabel: string;
    pricePlaceholder: string;
    qtyPlaceholder: string;
    productPlaceholder: string;
    genericAnswerPlaceholder: string;
  };
  nav: {
    home: string;
    records: string;
    shop: string;
  };
  records: {
    title: string;
    subtitle: string;
    todaySales: string;
    yesterdaySales: string;
    totalCredit: string;
    salesSavedToday: (count: number) => string;
    salesYesterday: (count: number) => string;
    customersPending: (count: number) => string;
    pendingTitle: (count: number) => string;
    syncNow: string;
    syncing: string;
    filterAll: string;
    filterSales: string;
    filterStock: string;
    filterCredit: string;
    saleTag: string;
    creditTag: string;
    paymentTag: string;
    openingStockTag: string;
    stockAddedTag: string;
    statusDemo: string;
    statusCorrected: string;
    statusSaved: string;
    totalAmount: string;
    noPrice: string;
    addedToCredit: string;
    paymentReceived: string;
    stockUpdated: string;
    emptyTitle: string;
    emptySubtitle: string;
    editModalTitle: string;
    editModalHint: (product: string, unit: string) => string;
    newQtyLabel: (unit: string) => string;
    deleteModalTitle: string;
    deleteModalHint: (label: string) => string;
    confirmDeleteBtn: string;
    keepRecordBtn: string;
  };
  shop: {
    title: string;
    demoModeLabel: string;
    yourShopLabel: string;
    ownerLabel: string;
    resetDemoBtn: string;
    createRealShopBtn: string;
    openDemoBtn: string;
    productsTitle: (count: number) => string;
    productsHint: string;
    voiceAddBtn: string;
    manualAddBtn: string;
    addFormTitle: string;
    itemNameLabel: string;
    itemNamePlaceholder: string;
    unitLabel: string;
    stockQtyLabel: string;
    pricePerUnitLabel: string;
    saveItemBtn: string;
    lowStock: string;
    available: string;
    creditTitle: string;
    creditHint: string;
    noCreditYet: string;
    creditPending: string;
    creditClear: string;
    addCreditBtn: string;
    paymentBtn: string;
    languageTitle: string;
    languageHint: string;
    voiceSupportTitle: string;
    voiceReadyLabel: (voiceName: string) => string;
    voiceMissingLabel: string;
    creditModalAddTitle: string;
    creditModalPayTitle: string;
    customerNameLabel: string;
    customerPlaceholder: string;
    amountLabel: string;
    resetModalTitle: string;
    resetModalHint: string;
    confirmResetBtn: string;
    itemSavedNote: string;
    resetDoneNote: string;
  };
  onboarding: {
    stepLabel: (step: number) => string;
    heroTitle: string;
    heroSubtitle: string;
    step1Title: string;
    step1Hint: string;
    step1Placeholder: string;
    step2Title: string;
    step2Hint: string;
    step2Placeholder: string;
    step3Title: string;
    step3Hint: string;
    step4Title: string;
    step4Subtitle: string;
    nameSummary: string;
    shopSummary: string;
    langSummary: string;
    speakBtn: string;
    nextBtn: string;
    skipBtn: string;
    backBtn: string;
    startShopBtn: string;
    preparingBtn: string;
    tryDemoBtn: string;
    demoPrompt: string;
    demoLink: string;
  };
  errors: {
    couldNotHear: string;
    noSpeechDetected: string;
    quantityUnclear: string;
    priceUnclear: string;
    unknownProduct: string;
    offlineSaved: string;
    micDenied: string;
    micUnavailable: string;
    micNetwork: string;
    micLanguageUnsupported: string;
    micInsecureContext: string;
    micUnsupported: string;
    ttsUnavailable: string;
    saveFailed: string;
  };
  answers: {
    todaySalesSummary: (total: string, count: number) => string;
    todaySalesLine: (total: string, count: number) => string;
    yesterdaySalesLine: (total: string, count: number) => string;
    customerCreditFound: (name: string, balance: string) => string;
    customerCreditNone: (name: string) => string;
    allCreditClear: string;
    totalCreditSummary: (total: string, customerCount: number, preview: string) => string;
    customerBalanceLine: (name: string, balance: string) => string;
    singleStockFound: (name: string, qty: number, unit: string) => string;
    allStockSummary: (count: number) => string;
  };
  saleSavedSpoken: string;
  stockSavedSpoken: string;
  creditSavedSpoken: string;
  paymentSavedSpoken: string;
  productAddedSpoken: string;
  typeInsteadLabel: string;
  typePlaceholder: string;
  sendBtn: string;
  loadingText: string;
  offlineBadge: string;
}

const HINGLISH_COPY: CopyBundle = {
  homeGreeting: 'Namaste! Aaj dukaan mein kya karna hai?',
  micIdle: 'Bolkar bataiye',
  micListening: 'Sun raha hoon... Bolna khatam hone par rokein',
  micProcessing: 'Samajh raha hoon...',
  micConfirm: 'Ek baar confirm kar dijiye.',
  micSuccess: 'Ho gaya! Aapka record save ho gaya.',
  startSpeaking: 'Bolna shuru karein',
  stopListening: 'Rokein',
  retryBtn: 'Dobara koshish karein',
  youSaidLabel: 'Aapne kaha:',
  liveTranscriptLabel: 'Live sun raha hoon:',
  voiceOn: 'Awaaz On',
  voiceMuted: 'Mute',
  languageSelectorLabel: 'Bhasha',
  states: {
    ready: 'Taiyaar (Ready)',
    listening: 'Sun raha hoon',
    processing: 'Samajh raha hoon',
    confirming: 'Confirm karein',
    saved: 'Save ho gaya',
  },
  confirmYes: 'HAAN, SAVE KARO',
  confirmNo: 'NAHI, BADLO',
  saveBtn: 'Save Karein',
  cancelBtn: 'Cancel',
  savingLabel: 'Save ho raha hai...',
  editRecordTitle: 'Record badlein',
  itemLabel: 'Samaan',
  quantityLabel: 'Ginti',
  priceLabel: 'Daam',
  customerLabel: 'Customer ka naam',
  rupeesLabel: 'Rupaye (₹)',
  viewConfirmBtn: 'Confirm Screen Dekhein',
  speakAgainBtn: 'Phir Se Bolein',
  continueBtn: 'Aage Badhein',
  skipBtn: 'Chhodein',
  backBtn: 'Peeche',
  newVoiceBtn: 'Naya Bolna Hai',
  viewRecordsBtn: 'Records Dekhein',
  trySayingLabel: 'Aise bolkar dekhiye',
  suggestions: [
    'Aaj ki bikri batao',
    'Naya samaan add karo',
    'Kis customer ka udhaar baaki hai?',
  ],
  shortcuts: {
    sales: 'Bikri',
    salesSub: 'Sales likhein',
    stock: 'Samaan',
    stockSub: 'Stock jodein',
    credit: 'Udhaar',
    creditSub: 'Customer hisaab',
    summary: 'Hisaab',
    summarySub: 'Aaj ka total',
  },
  shortcutSamples: {
    sales: 'Maine 5 kilo chawal becha',
    salesPrompt: 'Bolein aapne kya becha, jaise 5 kilo chawal becha.',
    stock: '20 packet biscuit aaye hain',
    stockPrompt: 'Bolein kaun sa naya samaan aaya hai, jaise 20 packet biscuit aaye hain.',
    credit: 'Ramesh ne 500 rupaye ka samaan udhaar liya',
    creditPrompt: 'Customer ka naam aur udhaar ki raqam bolein.',
    summaryQuery: 'Aaj kitni bikri hui?',
    addProductPrefill: 'Chai patti add karo, 20 packet, 50 rupaye per packet',
  },
  homeSummary: {
    title: 'Aaj Ka Hisaab',
    viewAll: 'Poora Dekhein',
    todaySales: 'Aaj ki Bikri',
    salesSavedCount: (count) => `${count} bikri save hui`,
    totalCredit: 'Kul Udhaar Baaki',
    customersCount: (count) => `${count} customers`,
    shopStock: 'Dukaan ka Samaan',
    allStock: (count) => `Sabhi Samaan (${count})`,
    offlinePending: (count) => `${count} offline record sync hone ke liye taiyaar hai.`,
    demoBanner: 'Demo Mode · Sample Dukaan',
    noPrice: 'Daam nahi',
    creditLabel: 'Udhaar',
    paymentLabel: 'Jama',
    addStockQtyLabel: 'Kitna stock add karein?',
    unitPriceLabel: 'Ek ka daam (₹)',
    pricePlaceholder: 'Daam rupaye mein likhein (jaise: 50)',
    qtyPlaceholder: 'Ginti likhein (jaise: 5)',
    productPlaceholder: 'Jaise: Chai patti, 20 packet, 50 rupaye',
    genericAnswerPlaceholder: 'Yahan likhein...',
  },
  nav: {
    home: 'Home',
    records: 'Records',
    shop: 'Settings',
  },
  records: {
    title: 'Dukaan ke Records',
    subtitle: 'Aaj ki bikri, kal ki bikri, naya samaan aur customer udhaar ka seedha hisaab.',
    todaySales: 'Aaj ki Bikri',
    yesterdaySales: 'Kal ki Bikri',
    totalCredit: 'Kul Udhaar Baaki',
    salesSavedToday: (count) => `${count} bikri aaj save hui`,
    salesYesterday: (count) => `${count} bikri kal ki`,
    customersPending: (count) => `${count} customers ka baaki`,
    pendingTitle: (count) => `Phone mein Pending Records (${count})`,
    syncNow: 'Abhi Sync Karein',
    syncing: 'Sync ho raha hai...',
    filterAll: 'Sabhi',
    filterSales: 'Bikri',
    filterStock: 'Samaan',
    filterCredit: 'Udhaar',
    saleTag: 'Bikri (Sale)',
    creditTag: 'Udhaar (Unpaid Credit)',
    paymentTag: 'Jama (Payment Received)',
    openingStockTag: 'Opening Stock',
    stockAddedTag: 'Stock Aaya',
    statusDemo: 'Sample Demo',
    statusCorrected: 'Corrected',
    statusSaved: 'Saved',
    totalAmount: 'Total amount',
    noPrice: 'Daam nahi likha',
    addedToCredit: 'Baaki mein juda',
    paymentReceived: 'Jama hua',
    stockUpdated: 'Stock updated',
    emptyTitle: 'Abhi koi record nahi hai',
    emptySubtitle: 'Home par jakar mic dabayein aur apni pehli bikri ya samaan bolkar save karein.',
    editModalTitle: 'Bikri ki ginti badlein',
    editModalHint: (p, u) => `${p} ki sahi ginti (${u}) likhein. Stock apne aap update ho jayega.`,
    newQtyLabel: (u) => `Nayi Ginti (${u})`,
    deleteModalTitle: 'Kya yeh record hatana hai?',
    deleteModalHint: (l) => `${l} delete ho jayega aur stock ya udhaar ka hisaab wapas sahi ho jayega.`,
    confirmDeleteBtn: 'Haan, Hatayein',
    keepRecordBtn: 'Nahi, Rakhein',
  },
  shop: {
    title: 'Dukaan aur Settings',
    demoModeLabel: 'Demo Mode · Sample Dukaan',
    yourShopLabel: 'Aapki Dukaan',
    ownerLabel: 'Dukaandar',
    resetDemoBtn: 'Demo Reset Karein',
    createRealShopBtn: 'Apni Asli Dukaan Banayein',
    openDemoBtn: 'Demo Dukaan Dekhein',
    productsTitle: (count) => `Dukaan ka Samaan (${count})`,
    productsHint: 'Har bikri par stock apne aap ghat jata hai.',
    voiceAddBtn: 'Bolkar Add Karein',
    manualAddBtn: 'Likhkar Add',
    addFormTitle: 'Naya samaan likhein',
    itemNameLabel: 'Samaan ka naam',
    itemNamePlaceholder: 'Jaise: Chai Patti',
    unitLabel: 'Unit',
    stockQtyLabel: 'Stock Ginti',
    pricePerUnitLabel: 'Ek ka Daam (₹)',
    saveItemBtn: 'Save Samaan',
    lowStock: 'Stock kam hai',
    available: 'Available',
    creditTitle: 'Customer Udhaar',
    creditHint: 'Baaki raqam alag dikhti hai — udhaar ko jama nahi mana jata.',
    noCreditYet: 'Abhi koi customer udhaar entry nahi hai.',
    creditPending: 'Udhaar Baaki',
    creditClear: 'Hisaab Clear',
    addCreditBtn: '+ Udhaar',
    paymentBtn: 'Jama',
    languageTitle: 'Bhasha (Language)',
    languageHint: 'AwaazSaathi isi bhasha mein dikhega, sunega aur bolega.',
    voiceSupportTitle: 'Awaaz Output Status',
    voiceReadyLabel: (v) => `Browser voice taiyaar: ${v}`,
    voiceMissingLabel: 'Is browser mein is bhasha ki bolne wali awaaz uplabdh nahi hai — jawab text mein dikhega.',
    creditModalAddTitle: 'Naya Udhaar Likhein',
    creditModalPayTitle: 'Udhaar Jama (Payment)',
    customerNameLabel: 'Customer ka naam',
    customerPlaceholder: 'Jaise: Ramesh',
    amountLabel: 'Kitne Rupaye (₹)',
    resetModalTitle: 'Demo dukaan reset karein?',
    resetModalHint: 'Milk (50), Rice (100 kg), Biscuits (30), Sugar (40 kg) aur sample customers phir se shuru wali sthiti mein aa jayenge.',
    confirmResetBtn: 'Haan, Reset Karein',
    itemSavedNote: 'Naya samaan list mein save ho gaya.',
    resetDoneNote: 'Demo dukaan ka data shuru se reset ho gaya.',
  },
  onboarding: {
    stepLabel: (step) => `Step ${step} of 4 · Dukaan Setup`,
    heroTitle: 'Bolkar chalayein apni poori dukaan.',
    heroSubtitle: 'Bikri, samaan aur udhaar — sab kuch bas apni bhasha mein bolkar save karein.',
    step1Title: 'Namaste! Aapka naam kya hai?',
    step1Hint: 'Bolkar batayein ya neeche apna naam likhein.',
    step1Placeholder: 'Jaise: Rajesh Gupta',
    step2Title: 'Aapki dukaan ka naam kya hai?',
    step2Hint: 'Apni dukaan ka naam batayein.',
    step2Placeholder: 'Jaise: Gupta Kirana Store',
    step3Title: 'Aap kis bhasha mein baat karna chahenge?',
    step3Hint: 'Apni pasand ki bhasha chunein — baad mein kabhi bhi badal sakte hain.',
    step4Title: 'Bahut badhiya! Aapki dukaan taiyaar hai.',
    step4Subtitle: 'Ab bas mic dabayein aur apni dukaan ka hisaab bolkar rakhein.',
    nameSummary: 'Naam',
    shopSummary: 'Dukaan',
    langSummary: 'Bhasha',
    speakBtn: 'Bolein',
    nextBtn: 'Aage Badhein',
    skipBtn: 'Abhi chhodein',
    backBtn: 'Peeche',
    startShopBtn: 'Dukaan Shuru Karein',
    preparingBtn: 'Taiyaar ho raha hai...',
    tryDemoBtn: 'Demo Dukaan Try Karein',
    demoPrompt: 'Bina registration ke aazmana chahte hain?',
    demoLink: 'Demo Dukaan Kholen (Milk, Rice, Biscuits, Sugar)',
  },
  errors: {
    couldNotHear: 'Koi baat nahi! Ek baar phir boliye ya neeche likhkar bhejein.',
    noSpeechDetected: 'Koi awaaz sunai nahi di. Mic ke paas bolkar dobara koshish karein.',
    quantityUnclear: 'Kitne packet ya kilo beche the?',
    priceUnclear: 'Kripya sahi daam rupaye mein likhein.',
    unknownProduct: 'Yeh samaan abhi list mein nahi hai. Kya ise add karna hai?',
    offlineSaved: 'Internet nahi hai. Aapka pending record phone mein save kar liya gaya hai.',
    micDenied: 'Microphone ki permission band hai. Browser settings mein mic allow karein ya neeche likhein.',
    micUnavailable: 'Is device par microphone nahi mila. Kripya mic check karein ya neeche likhkar batayein.',
    micNetwork: 'Speech service se connection nahi ho paya. Internet check karein ya neeche likhkar batayein.',
    micLanguageUnsupported: 'Is browser mein is bhasha ki voice recognition uplabdh nahi hai. Neeche likhkar batayein.',
    micInsecureContext: 'Microphone sirf HTTPS ya localhost par kaam karta hai. Neeche likhkar batayein.',
    micUnsupported: 'Is browser mein microphone voice recognition uplabdh nahi hai. Neeche likhkar batayein.',
    ttsUnavailable: 'Is bhasha ki bolne wali awaaz is browser mein uplabdh nahi hai. Jawab neeche text mein dikhaya gaya hai.',
    saveFailed: 'Record save nahi ho paya. Dobara koshish karein.',
  },
  answers: {
    todaySalesSummary: (total, count) => `Aaj aapki total bikri ${total} hui, kul ${count} bikri.`,
    todaySalesLine: (total, count) => `Aaj ki bikri: ${total} (${count} records)`,
    yesterdaySalesLine: (total, count) => `Kal ki bikri: ${total} (${count} records)`,
    customerCreditFound: (name, balance) => `${name} ka ${balance} udhaar baaki hai.`,
    customerCreditNone: (name) => `${name} ka koi udhaar baaki nahi hai.`,
    allCreditClear: 'Abhi kisi bhi customer ka udhaar baaki nahi hai.',
    totalCreditSummary: (total, count, preview) => `Kul ${total} udhaar ${count} customers se baaki hai. ${preview}.`,
    customerBalanceLine: (name, balance) => `${name}: ${balance} baaki`,
    singleStockFound: (name, qty, unit) => `${name} abhi ${qty} ${unit} stock mein bacha hai.`,
    allStockSummary: (count) => `Aapki dukaan mein abhi ${count} samaan stock mein hain.`,
  },
  saleSavedSpoken: 'Bahut badhiya! Aapki bikri save ho gayi.',
  stockSavedSpoken: 'Ho gaya! Naya samaan stock mein jud gaya.',
  creditSavedSpoken: 'Ho gaya! Customer ka udhaar likh liya gaya hai.',
  paymentSavedSpoken: 'Bahut badhiya! Udhaar jama ka hisaab save ho gaya.',
  productAddedSpoken: 'Bahut badhiya! Naya samaan list mein jud gaya.',
  typeInsteadLabel: 'Likhkar batayein',
  typePlaceholder: 'Jaise: Maine 5 kilo chawal becha',
  sendBtn: 'Bhejein',
  loadingText: 'AwaazSaathi khul raha hai...',
  offlineBadge: 'Offline',
};

const HINDI_COPY: CopyBundle = {
  ...HINGLISH_COPY,
  homeGreeting: 'नमस्ते! आज दुकान में क्या करना है?',
  micIdle: 'बोलकर बताइए',
  micListening: 'सुन रहा हूँ... बोलने के बाद रोकें',
  micProcessing: 'समझ रहा हूँ...',
  micConfirm: 'एक बार कन्फर्म कर दीजिए।',
  micSuccess: 'हो गया! आपका रिकॉर्ड सेव हो गया।',
  startSpeaking: 'बोलना शुरू करें',
  stopListening: 'रोकें',
  retryBtn: 'दोबारा कोशिश करें',
  youSaidLabel: 'आपने कहा:',
  liveTranscriptLabel: 'सीधे सुन रहा हूँ:',
  voiceOn: 'आवाज़ चालू',
  voiceMuted: 'आवाज़ बंद',
  languageSelectorLabel: 'भाषा',
  states: {
    ready: 'तैयार',
    listening: 'सुन रहा हूँ',
    processing: 'समझ रहा हूँ',
    confirming: 'पुष्टि करें',
    saved: 'सेव हो गया',
  },
  confirmYes: 'हाँ, सेव करो',
  confirmNo: 'नहीं, बदलो',
  saveBtn: 'सेव करें',
  cancelBtn: 'रद्द करें',
  savingLabel: 'सेव हो रहा है...',
  editRecordTitle: 'रिकॉर्ड बदलें',
  itemLabel: 'सामान',
  quantityLabel: 'मात्रा',
  priceLabel: 'दाम',
  customerLabel: 'ग्राहक का नाम',
  rupeesLabel: 'रुपये (₹)',
  viewConfirmBtn: 'पुष्टि देखें',
  speakAgainBtn: 'फिर से बोलें',
  continueBtn: 'आगे बढ़ें',
  skipBtn: 'छोड़ें',
  backBtn: 'पीछे',
  newVoiceBtn: 'नया बोलें',
  viewRecordsBtn: 'रिकॉर्ड देखें',
  trySayingLabel: 'ऐसे बोलकर देखिए',
  suggestions: [
    'आज की बिक्री बताओ',
    'नया सामान ऐड करो',
    'किस कस्टमर का उधार बाकी है?',
  ],
  shortcuts: {
    sales: 'बिक्री',
    salesSub: 'आज की बिक्री',
    stock: 'सामान',
    stockSub: 'स्टॉक जोड़ें',
    credit: 'उधार',
    creditSub: 'ग्राहक हिसाब',
    summary: 'हिसाब',
    summarySub: 'कुल कमाई',
  },
  shortcutSamples: {
    sales: 'मैंने 5 किलो चावल बेचा।',
    salesPrompt: 'बताइए आपने क्या बेचा, जैसे मैंने 5 किलो चावल बेचा।',
    stock: '20 पैकेट बिस्कुट आए हैं',
    stockPrompt: 'बताइए कौन सा नया सामान आया है, जैसे 20 पैकेट बिस्कुट आए हैं।',
    credit: 'रमेश ने 500 रुपये का सामान उधार लिया',
    creditPrompt: 'ग्राहक का नाम और उधार की रकम बताइए।',
    summaryQuery: 'आज कितनी बिक्री हुई?',
    addProductPrefill: 'चाय पत्ती ऐड करो, 20 पैकेट, 50 रुपये प्रति पैकेट',
  },
  homeSummary: {
    title: 'आज का हिसाब',
    viewAll: 'पूरा देखें',
    todaySales: 'आज की बिक्री',
    salesSavedCount: (count) => `${count} बिक्री सेव हुई`,
    totalCredit: 'कुल उधार बाकी',
    customersCount: (count) => `${count} ग्राहक`,
    shopStock: 'दुकान का सामान',
    allStock: (count) => `सभी सामान (${count})`,
    offlinePending: (count) => `${count} ऑफलाइन रिकॉर्ड सिंक के लिए तैयार हैं।`,
    demoBanner: 'डेमो मोड · नमूना दुकान',
    noPrice: 'दाम नहीं',
    creditLabel: 'उधार',
    paymentLabel: 'जमा',
    addStockQtyLabel: 'कितना स्टॉक जोड़ें?',
    unitPriceLabel: 'एक का दाम (₹)',
    pricePlaceholder: 'दाम रुपये में लिखें (जैसे: 50)',
    qtyPlaceholder: 'मात्रा लिखें (जैसे: 5)',
    productPlaceholder: 'जैसे: चाय पत्ती, 20 पैकेट, 50 रुपये',
    genericAnswerPlaceholder: 'यहाँ लिखें...',
  },
  nav: {
    home: 'होम',
    records: 'रिकॉर्ड',
    shop: 'सेटिंग्स',
  },
  records: {
    title: 'दुकान के रिकॉर्ड',
    subtitle: 'आज की बिक्री, कल की बिक्री, नया सामान और ग्राहक उधार का सीधा हिसाब।',
    todaySales: 'आज की बिक्री',
    yesterdaySales: 'कल की बिक्री',
    totalCredit: 'कुल उधार बाकी',
    salesSavedToday: (count) => `${count} बिक्री आज सेव हुई`,
    salesYesterday: (count) => `${count} बिक्री कल की`,
    customersPending: (count) => `${count} ग्राहकों का बाकी`,
    pendingTitle: (count) => `फोन में पेंडिंग रिकॉर्ड (${count})`,
    syncNow: 'अभी सिंक करें',
    syncing: 'सिंक हो रहा है...',
    filterAll: 'सभी',
    filterSales: 'बिक्री',
    filterStock: 'सामान',
    filterCredit: 'उधार',
    saleTag: 'बिक्री',
    creditTag: 'उधार बाकी',
    paymentTag: 'उधार जमा',
    openingStockTag: 'शुरुआती स्टॉक',
    stockAddedTag: 'स्टॉक आया',
    statusDemo: 'डेमो',
    statusCorrected: 'संशोधित',
    statusSaved: 'सेव्ड',
    totalAmount: 'कुल रकम',
    noPrice: 'दाम नहीं लिखा',
    addedToCredit: 'उधार में जुड़ा',
    paymentReceived: 'जमा हुआ',
    stockUpdated: 'स्टॉक अपडेट',
    emptyTitle: 'अभी कोई रिकॉर्ड नहीं है',
    emptySubtitle: 'होम पर जाकर माइक दबाएँ और अपनी पहली बिक्री या सामान बोलकर सेव करें।',
    editModalTitle: 'बिक्री की मात्रा बदलें',
    editModalHint: (p, u) => `${p} की सही मात्रा (${u}) लिखें। स्टॉक अपने आप अपडेट हो जाएगा।`,
    newQtyLabel: (u) => `नई मात्रा (${u})`,
    deleteModalTitle: 'क्या यह रिकॉर्ड हटाना है?',
    deleteModalHint: (l) => `${l} हट जाएगा और स्टॉक या उधार का हिसाब वापस सही हो जाएगा।`,
    confirmDeleteBtn: 'हाँ, हटाएँ',
    keepRecordBtn: 'नहीं, रखें',
  },
  shop: {
    title: 'दुकान और सेटिंग्स',
    demoModeLabel: 'डेमो मोड · नमूना दुकान',
    yourShopLabel: 'आपकी दुकान',
    ownerLabel: 'दुकानदार',
    resetDemoBtn: 'डेमो रीसेट करें',
    createRealShopBtn: 'अपनी असली दुकान बनाएँ',
    openDemoBtn: 'डेमो दुकान देखें',
    productsTitle: (count) => `दुकान का सामान (${count})`,
    productsHint: 'हर बिक्री पर स्टॉक अपने आप कम हो जाता है।',
    voiceAddBtn: 'बोलकर जोड़ें',
    manualAddBtn: 'लिखकर जोड़ें',
    addFormTitle: 'नया सामान लिखें',
    itemNameLabel: 'सामान का नाम',
    itemNamePlaceholder: 'जैसे: चाय पत्ती',
    unitLabel: 'इकाई',
    stockQtyLabel: 'स्टॉक मात्रा',
    pricePerUnitLabel: 'एक का दाम (₹)',
    saveItemBtn: 'सामान सेव करें',
    lowStock: 'स्टॉक कम है',
    available: 'उपलब्ध',
    creditTitle: 'ग्राहक उधार',
    creditHint: 'बाकी रकम अलग दिखती है — उधार को जमा नहीं माना जाता।',
    noCreditYet: 'अभी कोई ग्राहक उधार दर्ज नहीं है।',
    creditPending: 'उधार बाकी',
    creditClear: 'हिसाब साफ़',
    addCreditBtn: '+ उधार',
    paymentBtn: 'जमा',
    languageTitle: 'भाषा चुनें',
    languageHint: 'आवाज़साथी इसी भाषा में दिखेगा, सुनेगा और बोलेगा।',
    voiceSupportTitle: 'बोलने वाली आवाज़ स्थिति',
    voiceReadyLabel: (v) => `ब्राउज़र आवाज़ तैयार: ${v}`,
    voiceMissingLabel: 'इस ब्राउज़र में इस भाषा की बोलने वाली आवाज़ उपलब्ध नहीं है — उत्तर टेक्स्ट में दिखेगा।',
    creditModalAddTitle: 'नया उधार लिखें',
    creditModalPayTitle: 'उधार जमा लिखें',
    customerNameLabel: 'ग्राहक का नाम',
    customerPlaceholder: 'जैसे: रमेश',
    amountLabel: 'कितने रुपये (₹)',
    resetModalTitle: 'डेमो दुकान रीसेट करें?',
    resetModalHint: 'दूध, चावल, बिस्कुट, चीनी और नमूना ग्राहक फिर से शुरुआती स्थिति में आ जाएंगे।',
    confirmResetBtn: 'हाँ, रीसेट करें',
    itemSavedNote: 'नया सामान लिस्ट में सेव हो गया।',
    resetDoneNote: 'डेमो दुकान का डेटा शुरू से रीसेट हो गया।',
  },
  onboarding: {
    stepLabel: (step) => `चरण ${step} / 4 · दुकान सेटअप`,
    heroTitle: 'बोलकर चलाएँ अपनी पूरी दुकान।',
    heroSubtitle: 'बिक्री, सामान और उधार — सब कुछ बस अपनी भाषा में बोलकर सेव करें।',
    step1Title: 'नमस्ते! आपका नाम क्या है?',
    step1Hint: 'बोलकर बताएँ या नीचे अपना नाम लिखें।',
    step1Placeholder: 'जैसे: राजेश गुप्ता',
    step2Title: 'आपकी दुकान का नाम क्या है?',
    step2Hint: 'अपनी दुकान का नाम बताएँ।',
    step2Placeholder: 'जैसे: गुप्ता किराना स्टोर',
    step3Title: 'आप किस भाषा में बात करना चाहेंगे?',
    step3Hint: 'अपनी पसंद की भाषा चुनें — बाद में कभी भी बदल सकते हैं।',
    step4Title: 'बहुत बढ़िया! आपकी दुकान तैयार है।',
    step4Subtitle: 'अब बस माइक दबाएँ और बोलकर हिसाब रखें।',
    nameSummary: 'नाम',
    shopSummary: 'दुकान',
    langSummary: 'भाषा',
    speakBtn: 'बोलें',
    nextBtn: 'आगे बढ़ें',
    skipBtn: 'अभी छोड़ें',
    backBtn: 'पीछे',
    startShopBtn: 'दुकान शुरू करें',
    preparingBtn: 'तैयार हो रहा है...',
    tryDemoBtn: 'डेमो दुकान देखें',
    demoPrompt: 'बिना रजिस्ट्रेशन के आज़माना चाहते हैं?',
    demoLink: 'डेमो दुकान खोलें (दूध, चावल, बिस्कुट, चीनी)',
  },
  errors: {
    couldNotHear: 'कोई बात नहीं! एक बार फिर बोलिए या नीचे लिखकर भेजें।',
    noSpeechDetected: 'कोई आवाज़ सुनाई नहीं दी। माइक के पास बोलकर दोबारा कोशिश करें।',
    quantityUnclear: 'कितने पैकेट या किलो बेचे थे?',
    priceUnclear: 'कृपया सही दाम रुपये में लिखें।',
    unknownProduct: 'यह सामान अभी लिस्ट में नहीं है। क्या इसे जोड़ना है?',
    offlineSaved: 'इंटरनेट नहीं है। आपका रिकॉर्ड फोन में सेव कर लिया गया है।',
    micDenied: 'माइक्रोफ़ोन की अनुमति बंद है। ब्राउज़र सेटिंग्स में अनुमति दें या नीचे लिखें।',
    micUnavailable: 'इस डिवाइस पर माइक्रोफ़ोन नहीं मिला। कृपया माइक जाँचें या नीचे लिखें।',
    micNetwork: 'आवाज़ सेवा से नेटवर्क संपर्क नहीं हो पाया। इंटरनेट जाँचें या नीचे लिखें।',
    micLanguageUnsupported: 'इस ब्राउज़र में इस भाषा की आवाज़ पहचान उपलब्ध नहीं है। नीचे लिखकर बताएँ।',
    micInsecureContext: 'माइक्रोफ़ोन केवल HTTPS या localhost पर काम करता है। नीचे लिखकर बताएँ।',
    micUnsupported: 'इस ब्राउज़र में आवाज़ पहचान उपलब्ध नहीं है। नीचे लिखकर बताएँ।',
    ttsUnavailable: 'इस भाषा की बोलने वाली आवाज़ इस ब्राउज़र में उपलब्ध नहीं है। जवाब नीचे लिखा है।',
    saveFailed: 'रिकॉर्ड सेव नहीं हो पाया। दोबारा कोशिश करें।',
  },
  answers: {
    todaySalesSummary: (total, count) => `आज आपकी कुल बिक्री ${total} हुई, कुल ${count} बिक्री।`,
    todaySalesLine: (total, count) => `आज की बिक्री: ${total} (${count} रिकॉर्ड)`,
    yesterdaySalesLine: (total, count) => `कल की बिक्री: ${total} (${count} रिकॉर्ड)`,
    customerCreditFound: (name, balance) => `${name} का ${balance} उधार बाकी है।`,
    customerCreditNone: (name) => `${name} का कोई उधार बाकी नहीं है।`,
    allCreditClear: 'अभी किसी भी ग्राहक का उधार बाकी नहीं है।',
    totalCreditSummary: (total, count, preview) => `कुल ${total} उधार ${count} ग्राहकों का बाकी है। ${preview}।`,
    customerBalanceLine: (name, balance) => `${name}: ${balance} बाकी`,
    singleStockFound: (name, qty, unit) => `${name} अभी ${qty} ${unit} स्टॉक में बचा है।`,
    allStockSummary: (count) => `आपकी दुकान में अभी ${count} सामान स्टॉक में हैं।`,
  },
  saleSavedSpoken: 'बहुत बढ़िया! आपकी बिक्री सेव हो गई।',
  stockSavedSpoken: 'हो गया! नया सामान स्टॉक में जुड़ गया।',
  creditSavedSpoken: 'हो गया! ग्राहक का उधार सेव हो गया।',
  paymentSavedSpoken: 'बहुत बढ़िया! जमा राशि सेव हो गई।',
  productAddedSpoken: 'बहुत बढ़िया! नया सामान लिस्ट में जुड़ गया।',
  typeInsteadLabel: 'लिखकर बताएँ',
  typePlaceholder: 'जैसे: मैंने 5 किलो चावल बेचा।',
  sendBtn: 'भेजें',
  loadingText: 'आवाज़साथी खुल रहा है...',
  offlineBadge: 'ऑफलाइन',
};

const ENGLISH_COPY: CopyBundle = {
  ...HINGLISH_COPY,
  homeGreeting: 'Namaste! What would you like to do in your shop today?',
  micIdle: 'Tap and speak',
  micListening: 'Listening... Tap Stop when finished',
  micProcessing: 'Understanding...',
  micConfirm: 'Please confirm once.',
  micSuccess: 'Done! Your record has been saved.',
  startSpeaking: 'Start speaking',
  stopListening: 'Stop',
  retryBtn: 'Try again',
  youSaidLabel: 'You said:',
  liveTranscriptLabel: 'Listening live:',
  voiceOn: 'Voice On',
  voiceMuted: 'Muted',
  languageSelectorLabel: 'Language',
  states: {
    ready: 'Ready',
    listening: 'Listening',
    processing: 'Processing',
    confirming: 'Confirming',
    saved: 'Saved',
  },
  confirmYes: 'YES, SAVE',
  confirmNo: 'NO, CHANGE',
  saveBtn: 'Save',
  cancelBtn: 'Cancel',
  savingLabel: 'Saving...',
  editRecordTitle: 'Edit details',
  itemLabel: 'Item',
  quantityLabel: 'Quantity',
  priceLabel: 'Price',
  customerLabel: 'Customer name',
  rupeesLabel: 'Rupees (₹)',
  viewConfirmBtn: 'Review & Confirm',
  speakAgainBtn: 'Speak Again',
  continueBtn: 'Continue',
  skipBtn: 'Cancel',
  backBtn: 'Back',
  newVoiceBtn: 'Speak Again',
  viewRecordsBtn: 'View Records',
  trySayingLabel: 'Try saying',
  suggestions: [
    'Show today sales',
    'Add new stock',
    'Which customer has pending credit?',
  ],
  shortcuts: {
    sales: 'Sales',
    salesSub: 'Record a sale',
    stock: 'Stock',
    stockSub: 'Add inventory',
    credit: 'Credit',
    creditSub: 'Customer udhaar',
    summary: 'Summary',
    summarySub: 'Today total',
  },
  shortcutSamples: {
    sales: 'I sold 5 kilograms of rice.',
    salesPrompt: 'Tell me what you sold, like I sold 5 kilograms of rice.',
    stock: 'Added 20 packets of biscuits to stock',
    stockPrompt: 'Tell me which stock arrived, like 20 packets of biscuits.',
    credit: 'Ramesh took 500 rupees on credit',
    creditPrompt: 'Say the customer name and credit amount.',
    summaryQuery: 'Show today sales',
    addProductPrefill: 'Add Tea Powder, 20 packets, 50 rupees per packet',
  },
  homeSummary: {
    title: "Today's Summary",
    viewAll: 'View All',
    todaySales: "Today's Sales",
    salesSavedCount: (count) => `${count} sale${count === 1 ? '' : 's'} saved`,
    totalCredit: 'Pending Credit',
    customersCount: (count) => `${count} customer${count === 1 ? '' : 's'}`,
    shopStock: 'Shop Stock',
    allStock: (count) => `All Stock (${count})`,
    offlinePending: (count) => `${count} offline record${count === 1 ? '' : 's'} ready to sync.`,
    demoBanner: 'Demo Mode · Sample Shop',
    noPrice: 'No price',
    creditLabel: 'Credit',
    paymentLabel: 'Payment',
    addStockQtyLabel: 'How much stock to add?',
    unitPriceLabel: 'Price per unit (₹)',
    pricePlaceholder: 'Enter price in rupees (e.g. 50)',
    qtyPlaceholder: 'Enter quantity (e.g. 5)',
    productPlaceholder: 'Example: Tea Powder, 20 packets, 50 rupees',
    genericAnswerPlaceholder: 'Type here...',
  },
  nav: {
    home: 'Home',
    records: 'Records',
    shop: 'Settings',
  },
  records: {
    title: 'Shop Records',
    subtitle: "Simple history of today's sales, yesterday's sales, stock updates, and customer credit.",
    todaySales: "Today's Sales",
    yesterdaySales: "Yesterday's Sales",
    totalCredit: 'Total Credit Pending',
    salesSavedToday: (count) => `${count} sale${count === 1 ? '' : 's'} today`,
    salesYesterday: (count) => `${count} sale${count === 1 ? '' : 's'} yesterday`,
    customersPending: (count) => `${count} customer${count === 1 ? '' : 's'} owing`,
    pendingTitle: (count) => `Pending on This Phone (${count})`,
    syncNow: 'Sync Now',
    syncing: 'Syncing...',
    filterAll: 'All',
    filterSales: 'Sales',
    filterStock: 'Stock',
    filterCredit: 'Credit',
    saleTag: 'Sale',
    creditTag: 'Credit Given',
    paymentTag: 'Payment Received',
    openingStockTag: 'Opening Stock',
    stockAddedTag: 'Stock Added',
    statusDemo: 'Sample Demo',
    statusCorrected: 'Corrected',
    statusSaved: 'Saved',
    totalAmount: 'Total amount',
    noPrice: 'Price not entered',
    addedToCredit: 'Added to credit',
    paymentReceived: 'Payment received',
    stockUpdated: 'Stock updated',
    emptyTitle: 'No records yet',
    emptySubtitle: 'Go to Home, tap the microphone, and speak your first sale or stock entry.',
    editModalTitle: 'Edit Sale Quantity',
    editModalHint: (p, u) => `Enter the correct quantity (${u}) for ${p}. Stock will update automatically.`,
    newQtyLabel: (u) => `New Quantity (${u})`,
    deleteModalTitle: 'Delete this record?',
    deleteModalHint: (l) => `${l} will be removed and your stock or credit balance will be restored.`,
    confirmDeleteBtn: 'Yes, Delete',
    keepRecordBtn: 'No, Keep It',
  },
  shop: {
    title: 'Shop & Settings',
    demoModeLabel: 'Demo Mode · Sample Shop',
    yourShopLabel: 'Your Shop',
    ownerLabel: 'Owner',
    resetDemoBtn: 'Reset Demo',
    createRealShopBtn: 'Create My Own Shop',
    openDemoBtn: 'Open Demo Shop',
    productsTitle: (count) => `Shop Stock (${count})`,
    productsHint: 'Stock automatically decreases whenever you save a sale.',
    voiceAddBtn: 'Add by Voice',
    manualAddBtn: 'Add Manually',
    addFormTitle: 'Add new item',
    itemNameLabel: 'Item name',
    itemNamePlaceholder: 'Example: Tea Powder',
    unitLabel: 'Unit',
    stockQtyLabel: 'Stock Quantity',
    pricePerUnitLabel: 'Price per unit (₹)',
    saveItemBtn: 'Save Item',
    lowStock: 'Low stock',
    available: 'Available',
    creditTitle: 'Customer Credit',
    creditHint: 'Pending credit is tracked separately from received payments.',
    noCreditYet: 'No customer credit entries yet.',
    creditPending: 'Credit Pending',
    creditClear: 'Balance Clear',
    addCreditBtn: '+ Credit',
    paymentBtn: 'Paid',
    languageTitle: 'Language',
    languageHint: 'AwaazSaathi updates all labels, voice recognition, and spoken replies to this language.',
    voiceSupportTitle: 'Spoken Voice Status',
    voiceReadyLabel: (v) => `Browser voice active: ${v}`,
    voiceMissingLabel: 'No matching spoken voice is installed in this browser for this language — replies will appear as text.',
    creditModalAddTitle: 'Record Customer Credit',
    creditModalPayTitle: 'Record Payment Received',
    customerNameLabel: 'Customer name',
    customerPlaceholder: 'Example: Ramesh',
    amountLabel: 'Amount (₹)',
    resetModalTitle: 'Reset Demo Shop?',
    resetModalHint: 'Milk (50), Rice (100 kg), Biscuits (30), Sugar (40 kg), and sample customers will be restored to default values.',
    confirmResetBtn: 'Yes, Reset',
    itemSavedNote: 'New item saved to your shop.',
    resetDoneNote: 'Demo shop data has been reset.',
  },
  onboarding: {
    stepLabel: (step) => `Step ${step} of 4 · Shop Setup`,
    heroTitle: 'Run your entire shop just by speaking.',
    heroSubtitle: 'Sales, stock, and customer credit — speak naturally in your own language and save in seconds.',
    step1Title: 'Namaste! What is your name?',
    step1Hint: 'Speak your name or type it below.',
    step1Placeholder: 'Example: Rajesh Gupta',
    step2Title: 'What is your shop name?',
    step2Hint: 'Tell us the name of your store.',
    step2Placeholder: 'Example: Gupta Kirana Store',
    step3Title: 'Which language do you prefer?',
    step3Hint: 'Pick your preferred language — you can change it anytime later.',
    step4Title: 'Wonderful! Your shop is ready.',
    step4Subtitle: 'Just tap the microphone and speak naturally to manage your shop.',
    nameSummary: 'Name',
    shopSummary: 'Shop',
    langSummary: 'Language',
    speakBtn: 'Speak',
    nextBtn: 'Continue',
    skipBtn: 'Skip for now',
    backBtn: 'Back',
    startShopBtn: 'Open My Shop',
    preparingBtn: 'Setting up...',
    tryDemoBtn: 'Try Demo Shop',
    demoPrompt: 'Want to try right away without setup?',
    demoLink: 'Open Demo Shop (Milk, Rice, Biscuits, Sugar)',
  },
  errors: {
    couldNotHear: 'No worries! Please speak once more or type your entry below.',
    noSpeechDetected: 'No speech was detected. Please speak clearly near the microphone and try again.',
    quantityUnclear: 'How many packets or kilograms did you sell?',
    priceUnclear: 'Please enter a valid price in rupees.',
    unknownProduct: 'This item is not in your list yet. Should I add it?',
    offlineSaved: 'No internet right now. Your record is saved safely on this phone to sync later.',
    micDenied: 'Microphone permission was denied. Please allow microphone access in browser settings, or type below.',
    micUnavailable: 'No microphone was detected on this device. Please connect a mic or type below.',
    micNetwork: 'Speech recognition could not reach the browser speech service. Check your connection or type below.',
    micLanguageUnsupported: 'Speech recognition for this language is not supported by your browser. You can type below instead.',
    micInsecureContext: 'Microphone access requires HTTPS or localhost. You can type below instead.',
    micUnsupported: 'Speech recognition is not supported in this browser. You can type below instead.',
    ttsUnavailable: 'Spoken voice output for this language is not available in this browser. The response is shown as text below.',
    saveFailed: 'Could not save the record. Please try again.',
  },
  answers: {
    todaySalesSummary: (total, count) => `Today's total sales are ${total} across ${count} sale${count === 1 ? '' : 's'}.`,
    todaySalesLine: (total, count) => `Today's sales: ${total} (${count} records)`,
    yesterdaySalesLine: (total, count) => `Yesterday's sales: ${total} (${count} records)`,
    customerCreditFound: (name, balance) => `${name} has ${balance} pending credit.`,
    customerCreditNone: (name) => `No pending credit found for ${name}.`,
    allCreditClear: 'No customer has pending credit right now.',
    totalCreditSummary: (total, count, preview) => `Total pending credit is ${total} from ${count} customers. ${preview}.`,
    customerBalanceLine: (name, balance) => `${name}: ${balance} pending`,
    singleStockFound: (name, qty, unit) => `You have ${qty} ${unit} of ${name} in stock.`,
    allStockSummary: (count) => `You have ${count} items in your shop stock.`,
  },
  saleSavedSpoken: 'Great! Your sale has been saved.',
  stockSavedSpoken: 'Done! Stock has been updated.',
  creditSavedSpoken: 'Done! Customer credit has been saved.',
  paymentSavedSpoken: 'Great! Payment received has been recorded.',
  productAddedSpoken: 'Great! New item added to your shop list.',
  typeInsteadLabel: 'Type instead',
  typePlaceholder: 'Example: I sold 5 kilograms of rice.',
  sendBtn: 'Send',
  loadingText: 'Opening AwaazSaathi...',
  offlineBadge: 'Offline',
};

const KANNADA_COPY: CopyBundle = {
  homeGreeting: 'ನಮಸ್ತೆ! ಇಂದು ಅಂಗಡಿಯಲ್ಲಿ ಏನು ಮಾಡಬೇಕು?',
  micIdle: 'ಮಾತನಾಡಲು ಪ್ರಾರಂಭಿಸಿ',
  micListening: 'ಕೇಳಿಸಿಕೊಳ್ಳುತ್ತಿದ್ದೇನೆ... ಮುಗಿದ ಮೇಲೆ ನಿಲ್ಲಿಸಿ',
  micProcessing: 'ಅರ್ಥಮಾಡಿಕೊಳ್ಳುತ್ತಿದ್ದೇನೆ...',
  micConfirm: 'ಒಮ್ಮೆ ಪರಿಶೀಲಿಸಿ ದೃಢೀಕರಿಸಿ.',
  micSuccess: 'ಆಯಿತು! ನಿಮ್ಮ ದಾಖಲೆ ಉಳಿಸಲಾಗಿದೆ.',
  startSpeaking: 'ಮಾತನಾಡಲು ಪ್ರಾರಂಭಿಸಿ',
  stopListening: 'ನಿಲ್ಲಿಸಿ',
  retryBtn: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ',
  youSaidLabel: 'ನೀವು ಹೇಳಿದ್ದು:',
  liveTranscriptLabel: 'ನೇರವಾಗಿ ಕೇಳುತ್ತಿದೆ:',
  voiceOn: 'ಧ್ವನಿ ಆನ್',
  voiceMuted: 'ಮ್ಯೂಟ್',
  languageSelectorLabel: 'ಭಾಷೆ',
  states: {
    ready: 'ಸಿದ್ಧ',
    listening: 'ಕೇಳುತ್ತಿದೆ',
    processing: 'ಪರಿಶೀಲನೆ',
    confirming: 'ದೃಢೀಕರಣ',
    saved: 'ಉಳಿಸಿದೆ',
  },
  confirmYes: 'ಹೌದು, ಉಳಿಸಿ',
  confirmNo: 'ರದ್ದುಮಾಡಿ / ಬದಲಿಸಿ',
  saveBtn: 'ಉಳಿಸಿ',
  cancelBtn: 'ರದ್ದುಮಾಡಿ',
  savingLabel: 'ಉಳಿಸಲಾಗುತ್ತಿದೆ...',
  editRecordTitle: 'ವಿವರಗಳನ್ನು ಬದಲಿಸಿ',
  itemLabel: 'ಸರಕು',
  quantityLabel: 'ಪ್ರಮಾಣ',
  priceLabel: 'ಬೆಲೆ',
  customerLabel: 'ಗ್ರಾಹಕರ ಹೆಸರು',
  rupeesLabel: 'ರೂಪಾಯಿ (₹)',
  viewConfirmBtn: 'ದೃಢೀಕರಣ ನೋಡಿ',
  speakAgainBtn: 'ಮತ್ತೆ ಮಾತನಾಡಿ',
  continueBtn: 'ಮುಂದುವರಿಯಿರಿ',
  skipBtn: 'ರದ್ದುಮಾಡಿ',
  backBtn: 'ಹಿಂದೆ',
  newVoiceBtn: 'ಹೊಸದಾಗಿ ಹೇಳಿ',
  viewRecordsBtn: 'ದಾಖಲೆಗಳು ನೋಡಿ',
  trySayingLabel: 'ಈ ರೀತಿ ಹೇಳಿ ನೋಡಿ',
  suggestions: [
    'ಇಂದಿನ ಮಾರಾಟ ಎಷ್ಟು?',
    'ಹೊಸ ಸರಕು ಸೇರಿಸಿ',
    'ಯಾವ ಗ್ರಾಹಕರ ಸಾಲ ಬಾಕಿ ಇದೆ?',
  ],
  shortcuts: {
    sales: 'ಮಾರಾಟ',
    salesSub: 'ಮಾರಾಟ ಬರೆಯಿರಿ',
    stock: 'ಸರಕು',
    stockSub: 'ಸ್ಟಾಕ್ ಸೇರಿಸಿ',
    credit: 'ಸಾಲ',
    creditSub: 'ಗ್ರಾಹಕರ ಬಾಕಿ',
    summary: 'ಲೆಕ್ಕ',
    summarySub: 'ಇಂದಿನ ಒಟ್ಟು',
  },
  shortcutSamples: {
    sales: 'ನಾನು 5 ಕೆಜಿ ಅಕ್ಕಿ ಮಾರಿದ್ದೇನೆ.',
    salesPrompt: 'ಏನು ಮಾರಿದ್ದೀರಿ ಎಂದು ಹೇಳಿ, ಉದಾಹರಣೆಗೆ ನಾನು 5 ಕೆಜಿ ಅಕ್ಕಿ ಮಾರಿದ್ದೇನೆ.',
    stock: '20 ಪ್ಯಾಕೆಟ್ ಬಿಸ್ಕೆಟ್ ಬಂದಿದೆ',
    stockPrompt: 'ಯಾವ ಹೊಸ ಸರಕು ಬಂದಿದೆ ಎಂದು ಹೇಳಿ, ಉದಾಹರಣೆಗೆ 20 ಪ್ಯಾಕೆಟ್ ಬಿಸ್ಕೆಟ್ ಬಂದಿದೆ.',
    credit: 'ರಮೇಶ್ 500 ರೂಪಾಯಿ ಸಾಲ ತೆಗೆದುಕೊಂಡಿದ್ದಾರೆ',
    creditPrompt: 'ಗ್ರಾಹಕರ ಹೆಸರು ಮತ್ತು ಸಾಲದ ಮೊತ್ತ ಹೇಳಿ.',
    summaryQuery: 'ಇಂದಿನ ಮಾರಾಟ ಎಷ್ಟು?',
    addProductPrefill: 'ಚಹಾ ಪುಡಿ ಸೇರಿಸಿ, 20 ಪ್ಯಾಕೆಟ್, 50 ರೂಪಾಯಿ',
  },
  homeSummary: {
    title: 'ಇಂದಿನ ಲೆಕ್ಕ',
    viewAll: 'ಎಲ್ಲಾ ನೋಡಿ',
    todaySales: 'ಇಂದಿನ ಮಾರಾಟ',
    salesSavedCount: (count) => `${count} ಮಾರಾಟ ಉಳಿಸಲಾಗಿದೆ`,
    totalCredit: 'ಒಟ್ಟು ಸಾಲ ಬಾಕಿ',
    customersCount: (count) => `${count} ಗ್ರಾಹಕರು`,
    shopStock: 'ಅಂಗಡಿಯ ಸರಕು',
    allStock: (count) => `ಎಲ್ಲಾ ಸರಕು (${count})`,
    offlinePending: (count) => `${count} ಆಫ್‌ಲೈನ್ ದಾಖಲೆ ಸಿಂಕ್ ಆಗಲು ಸಿದ್ಧವಾಗಿದೆ.`,
    demoBanner: 'ಡೆಮೋ ಅಂಗಡಿ · ಮಾದರಿ',
    noPrice: 'ಬೆಲೆ ಇಲ್ಲ',
    creditLabel: 'ಸಾಲ',
    paymentLabel: 'ಜಮಾ',
    addStockQtyLabel: 'ಎಷ್ಟು ಸರಕು ಸೇರಿಸಬೇಕು?',
    unitPriceLabel: 'ಒಂದರ ಬೆಲೆ (₹)',
    pricePlaceholder: 'ಬೆಲೆ ರೂಪಾಯಿಯಲ್ಲಿ ಬರೆಯಿರಿ (ಉದಾ: 50)',
    qtyPlaceholder: 'ಪ್ರಮಾಣ ಬರೆಯಿರಿ (ಉದಾ: 5)',
    productPlaceholder: 'ಉದಾ: ಚಹಾ ಪುಡಿ, 20 ಪ್ಯಾಕೆಟ್, 50 ರೂಪಾಯಿ',
    genericAnswerPlaceholder: 'ಇಲ್ಲಿ ಬರೆಯಿರಿ...',
  },
  nav: {
    home: 'ಮುಖಪುಟ',
    records: 'ದಾಖಲೆಗಳು',
    shop: 'ಸೆಟ್ಟಿಂಗ್ಗಳು',
  },
  records: {
    title: 'ಅಂಗಡಿಯ ದಾಖಲೆಗಳು',
    subtitle: 'ಇಂದಿನ ಮಾರಾಟ, ನಿನ್ನೆಯ ಮಾರಾಟ, ಸರಕು ಮತ್ತು ಗ್ರಾಹಕರ ಸಾಲದ ಸುಲಭ ಲೆಕ್ಕ.',
    todaySales: 'ಇಂದಿನ ಮಾರಾಟ',
    yesterdaySales: 'ನಿನ್ನೆಯ ಮಾರಾಟ',
    totalCredit: 'ಒಟ್ಟು ಸಾಲ ಬಾಕಿ',
    salesSavedToday: (count) => `ಇಂದು ${count} ಮಾರಾಟ ಉಳಿಸಲಾಗಿದೆ`,
    salesYesterday: (count) => `ನಿನ್ನೆ ${count} ಮಾರಾಟ`,
    customersPending: (count) => `${count} ಗ್ರಾಹಕರ ಬಾಕಿ`,
    pendingTitle: (count) => `ಫೋನ್‌ನಲ್ಲಿ ಬಾಕಿ ಇರುವ ದಾಖಲೆಗಳು (${count})`,
    syncNow: 'ಈಗ ಸಿಂಕ್ ಮಾಡಿ',
    syncing: 'ಸಿಂಕ್ ಆಗುತ್ತಿದೆ...',
    filterAll: 'ಎಲ್ಲಾ',
    filterSales: 'ಮಾರಾಟ',
    filterStock: 'ಸರಕು',
    filterCredit: 'ಸಾಲ',
    saleTag: 'ಮಾರಾಟ',
    creditTag: 'ಸಾಲ ಬಾಕಿ',
    paymentTag: 'ಸಾಲ ಜಮಾ',
    openingStockTag: 'ಆರಂಭಿಕ ಸರಕು',
    stockAddedTag: 'ಸರಕು ಬಂದಿದೆ',
    statusDemo: 'ಡೆಮೋ',
    statusCorrected: 'ತಿದ್ದುಪಡಿ',
    statusSaved: 'ಉಳಿಸಲಾಗಿದೆ',
    totalAmount: 'ಒಟ್ಟು ಮೊತ್ತ',
    noPrice: 'ಬೆಲೆ ಬರೆದಿಲ್ಲ',
    addedToCredit: 'ಸಾಲಕ್ಕೆ ಸೇರಿದೆ',
    paymentReceived: 'ಜಮಾ ಆಗಿದೆ',
    stockUpdated: 'ಸರಕು ಅಪ್‌ಡೇಟ್',
    emptyTitle: 'ಇನ್ನೂ ಯಾವುದೇ ದಾಖಲೆ ಇಲ್ಲ',
    emptySubtitle: 'ಮುಖಪುಟಕ್ಕೆ ಹೋಗಿ ಮೈಕ್ ಒತ್ತಿ, ನಿಮ್ಮ ಮೊದಲ ಮಾರಾಟ ಅಥವಾ ಸರಕು ಹೇಳಿ ಉಳಿಸಿ.',
    editModalTitle: 'ಮಾರಾಟದ ಪ್ರಮಾಣ ಬದಲಿಸಿ',
    editModalHint: (p, u) => `${p} ಸರಿಯಾದ ಪ್ರಮಾಣ (${u}) ಬರೆಯಿರಿ. ಸರಕು ತಾನಾಗಿಯೇ ಅಪ್‌ಡೇಟ್ ಆಗುತ್ತದೆ.`,
    newQtyLabel: (u) => `ಹೊಸ ಪ್ರಮಾಣ (${u})`,
    deleteModalTitle: 'ಈ ದಾಖಲೆಯನ್ನು ತೆಗೆಯಬೇಕೇ?',
    deleteModalHint: (l) => `${l} ತೆಗೆದುಹಾಕಲಾಗುತ್ತದೆ ಮತ್ತು ಸರಕು ಅಥವಾ ಸಾಲದ ಲೆಕ್ಕ ಸರಿಯಾಗುತ್ತದೆ.`,
    confirmDeleteBtn: 'ಹೌದು, ತೆಗೆಯಿರಿ',
    keepRecordBtn: 'ಬೇಡ, ಇರಲಿ',
  },
  shop: {
    title: 'ಅಂಗಡಿ ಮತ್ತು ಸೆಟ್ಟಿಂಗ್ಗಳು',
    demoModeLabel: 'ಡೆಮೋ ಅಂಗಡಿ · ಮಾದರಿ',
    yourShopLabel: 'ನಿಮ್ಮ ಅಂಗಡಿ',
    ownerLabel: 'ಅಂಗಡಿ ಮಾಲೀಕರು',
    resetDemoBtn: 'ಡೆಮೋ ರೀಸೆಟ್ ಮಾಡಿ',
    createRealShopBtn: 'ನನ್ನ ಸ್ವಂತ ಅಂಗಡಿ ತೆರೆಯಿರಿ',
    openDemoBtn: 'ಡೆಮೋ ಅಂಗಡಿ ನೋಡಿ',
    productsTitle: (count) => `ಅಂಗಡಿಯ ಸರಕು (${count})`,
    productsHint: 'ಪ್ರತಿ ಮಾರಾಟದ ನಂತರ ಸರಕು ತಾನಾಗಿಯೇ ಕಡಿಮೆಯಾಗುತ್ತದೆ.',
    voiceAddBtn: 'ಮಾತನಾಡಿ ಸೇರಿಸಿ',
    manualAddBtn: 'ಬರೆದು ಸೇರಿಸಿ',
    addFormTitle: 'ಹೊಸ ಸರಕು ಬರೆಯಿರಿ',
    itemNameLabel: 'ಸರಕಿನ ಹೆಸರು',
    itemNamePlaceholder: 'ಉದಾ: ಚಹಾ ಪುಡಿ',
    unitLabel: 'ಅಳತೆ',
    stockQtyLabel: 'ಸರಕು ಪ್ರಮಾಣ',
    pricePerUnitLabel: 'ಒಂದರ ಬೆಲೆ (₹)',
    saveItemBtn: 'ಉಳಿಸಿ',
    lowStock: 'ಸರಕು ಕಡಿಮೆ ಇದೆ',
    available: 'ಲಭ್ಯವಿದೆ',
    creditTitle: 'ಗ್ರಾಹಕರ ಸಾಲ',
    creditHint: 'ಬಾಕಿ ಸಾಲ ಮತ್ತು ಬಂದ ಹಣವನ್ನು ಬೇರೆಬೇರೆಯಾಗಿ ತೋರಿಸಲಾಗುತ್ತದೆ.',
    noCreditYet: 'ಇನ್ನೂ ಯಾವುದೇ ಗ್ರಾಹಕರ ಸಾಲ ದಾಖಲಾಗಿಲ್ಲ.',
    creditPending: 'ಸಾಲ ಬಾಕಿ',
    creditClear: 'ಲೆಕ್ಕ ಚುಕ್ತಾ',
    addCreditBtn: '+ ಸಾಲ',
    paymentBtn: 'ಜಮಾ',
    languageTitle: 'ಭಾಷೆ ಆಯ್ಕೆ (Language)',
    languageHint: 'ಆಯ್ಕೆ ಮಾಡಿದ ಭಾಷೆಯಲ್ಲಿಯೇ ಎಲ್ಲಾ ಬಟನ್, ಮೈಕ್ ಮತ್ತು ಧ್ವನಿ ಉತ್ತರ ಕೆಲಸ ಮಾಡುತ್ತದೆ.',
    voiceSupportTitle: 'ಧ್ವನಿ ಉತ್ತರ ಸ್ಥಿತಿ',
    voiceReadyLabel: (v) => `ಬ್ರೌಸರ್ ಧ್ವನಿ ಸಿದ್ಧವಾಗಿದೆ: ${v}`,
    voiceMissingLabel: 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಕನ್ನಡ ಧ್ವನಿ ಲಭ್ಯವಿಲ್ಲ — ಉತ್ತರವನ್ನು ಕೆಳಗೆ ಬರಹದಲ್ಲಿ ತೋರಿಸಲಾಗುತ್ತದೆ.',
    creditModalAddTitle: 'ಹೊಸ ಸಾಲ ಬರೆಯಿರಿ',
    creditModalPayTitle: 'ಸಾಲ ಜಮಾ ಬರೆಯಿರಿ',
    customerNameLabel: 'ಗ್ರಾಹಕರ ಹೆಸರು',
    customerPlaceholder: 'ಉದಾ: ರಮೇಶ್',
    amountLabel: 'ಎಷ್ಟು ರೂಪಾಯಿ (₹)',
    resetModalTitle: 'ಡೆಮೋ ಅಂಗಡಿ ರೀಸೆಟ್ ಮಾಡಬೇಕೇ?',
    resetModalHint: 'ಹಾಲು (50), ಅಕ್ಕಿ (100 kg), ಬಿಸ್ಕೆಟ್ (30), ಸಕ್ಕರೆ (40 kg) ಮತ್ತು ಮಾದರಿ ಗ್ರಾಹಕರು ಮೊದಲಿನ ಸ್ಥಿತಿಗೆ ಬರುತ್ತಾರೆ.',
    confirmResetBtn: 'ಹೌದು, ರೀಸೆಟ್ ಮಾಡಿ',
    itemSavedNote: 'ಹೊಸ ಸರಕು ಪಟ್ಟಿಯಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ.',
    resetDoneNote: 'ಡೆಮೋ ಅಂಗಡಿ ಡೇಟಾ ಮೊದಲಿನಂತೆ ರೀಸೆಟ್ ಆಗಿದೆ.',
  },
  onboarding: {
    stepLabel: (step) => `ಹಂತ ${step} / 4 · ಅಂಗಡಿ ಸಿದ್ಧತೆ`,
    heroTitle: 'ಮಾತನಾಡಿ ನಿಮ್ಮ ಇಡೀ ಅಂಗಡಿ ನಡೆಸಿ.',
    heroSubtitle: 'ಮಾರಾಟ, ಸರಕು ಮತ್ತು ಸಾಲ — ಎಲ್ಲವನ್ನೂ ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ಹೇಳಿ ಸುಲಭವಾಗಿ ಉಳಿಸಿ.',
    step1Title: 'ನಮಸ್ತೆ! ನಿಮ್ಮ ಹೆಸರೇನು?',
    step1Hint: 'ಮಾತನಾಡಿ ಹೇಳಿ ಅಥವಾ ಕೆಳಗೆ ನಿಮ್ಮ ಹೆಸರು ಬರೆಯಿರಿ.',
    step1Placeholder: 'ಉದಾ: ರಾಜೇಶ್ ಗೌಡ',
    step2Title: 'ನಿಮ್ಮ ಅಂಗಡಿಯ ಹೆಸರೇನು?',
    step2Hint: 'ನಿಮ್ಮ ಅಂಗಡಿಯ ಹೆಸರು ಹೇಳಿ.',
    step2Placeholder: 'ಉದಾ: ಲಕ್ಷ್ಮಿ ಕಿರಾಣಿ ಅಂಗಡಿ',
    step3Title: 'ನೀವು ಯಾವ ಭಾಷೆಯಲ್ಲಿ ಮಾತನಾಡಲು ಇಚ್ಛಿಸುತ್ತೀರಿ?',
    step3Hint: 'ನಿಮ್ಮ ಭಾಷೆ ಆಯ್ಕೆ ಮಾಡಿ — ನಂತರ ಯಾವಾಗ ಬೇಕಾದರೂ ಬದಲಿಸಬಹುದು.',
    step4Title: 'ತುಂಬಾ ಒಳ್ಳೆಯದು! ನಿಮ್ಮ ಅಂಗಡಿ ಸಿದ್ಧವಾಗಿದೆ.',
    step4Subtitle: 'ಈಗ ಮೈಕ್ ಒತ್ತಿ, ಮಾತನಾಡಿ ನಿಮ್ಮ ಅಂಗಡಿಯ ಲೆಕ್ಕ ಇಟ್ಟುಕೊಳ್ಳಿ.',
    nameSummary: 'ಹೆಸರು',
    shopSummary: 'ಅಂಗಡಿ',
    langSummary: 'ಭಾಷೆ',
    speakBtn: 'ಮಾತನಾಡಿ',
    nextBtn: 'ಮುಂದುವರಿಯಿರಿ',
    skipBtn: 'ಈಗ ಬಿಡಿ',
    backBtn: 'ಹಿಂದೆ',
    startShopBtn: 'ಅಂಗಡಿ ಪ್ರಾರಂಭಿಸಿ',
    preparingBtn: 'ಸಿದ್ಧವಾಗುತ್ತಿದೆ...',
    tryDemoBtn: 'ಡೆಮೋ ಅಂಗಡಿ ನೋಡಿ',
    demoPrompt: 'ನೋಂದಣಿ ಇಲ್ಲದೆ ಮೊದಲು ಪ್ರಯತ್ನಿಸಿ ನೋಡಬೇಕೇ?',
    demoLink: 'ಡೆಮೋ ಅಂಗಡಿ ತೆರೆಯಿರಿ (ಹಾಲು, ಅಕ್ಕಿ, ಬಿಸ್ಕೆಟ್, ಸಕ್ಕರೆ)',
  },
  errors: {
    couldNotHear: 'ಪರವಾಗಿಲ್ಲ! ದಯವಿಟ್ಟು ಇನ್ನೊಮ್ಮೆ ಹೇಳಿ ಅಥವಾ ಕೆಳಗೆ ಬರೆದು ಕಳುಹಿಸಿ.',
    noSpeechDetected: 'ಯಾವುದೇ ಮಾತು ಕೇಳಿಸಲಿಲ್ಲ. ಮೈಕ್ ಹತ್ತಿರ ಸ್ಪಷ್ಟವಾಗಿ ಮಾತನಾಡಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
    quantityUnclear: 'ಎಷ್ಟು ಕೆಜಿ ಅಥವಾ ಪ್ಯಾಕೆಟ್ ಮಾರಿದ್ದೀರಿ?',
    priceUnclear: 'ದಯವಿಟ್ಟು ಸರಿಯಾದ ಬೆಲೆಯನ್ನು ರೂಪಾಯಿಯಲ್ಲಿ ಬರೆಯಿರಿ.',
    unknownProduct: 'ಈ ಸರಕು ಇನ್ನೂ ಪಟ್ಟಿಯಲ್ಲಿ ಇಲ್ಲ. ಇದನ್ನು ಸೇರಿಸಬೇಕೇ?',
    offlineSaved: 'ಇಂಟರ್ನೆಟ್ ಇಲ್ಲ. ನಿಮ್ಮ ದಾಖಲೆಯನ್ನು ಫೋನ್‌ನಲ್ಲಿ ಸುರಕ್ಷಿತವಾಗಿ ಉಳಿಸಲಾಗಿದೆ.',
    micDenied: 'ಮೈಕ್ರೋಫೋನ್ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ. ಬ್ರೌಸರ್ ಸೆಟ್ಟಿಂಗ್‌ಗಳಲ್ಲಿ ಅನುಮತಿ ನೀಡಿ ಅಥವಾ ಕೆಳಗೆ ಬರೆಯಿರಿ.',
    micUnavailable: 'ಈ ಸಾಧನದಲ್ಲಿ ಮೈಕ್ರೋಫೋನ್ ಕಂಡುಬಂದಿಲ್ಲ. ಮೈಕ್ ಪರಿಶೀಲಿಸಿ ಅಥವಾ ಕೆಳಗೆ ಬರೆಯಿರಿ.',
    micNetwork: 'ಧ್ವನಿ ಸೇವೆಗೆ ನೆಟ್‌ವರ್ಕ್ ಸಂಪರ್ಕ ಸಿಗಲಿಲ್ಲ. ಇಂಟರ್ನೆಟ್ ಪರಿಶೀಲಿಸಿ ಅಥವಾ ಕೆಳಗೆ ಬರೆಯಿರಿ.',
    micLanguageUnsupported: 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಕನ್ನಡ ಧ್ವನಿ ಗುರುತಿಸುವಿಕೆ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ಕೆಳಗೆ ಬರೆದು ಕಳುಹಿಸಿ.',
    micInsecureContext: 'ಮೈಕ್ರೋಫೋನ್ HTTPS ಅಥವಾ localhost ನಲ್ಲಿ ಮಾತ್ರ ಕೆಲಸ ಮಾಡುತ್ತದೆ. ಕೆಳಗೆ ಬರೆದು ಕಳುಹಿಸಿ.',
    micUnsupported: 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಗುರುತಿಸುವಿಕೆ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ಕೆಳಗೆ ಬರೆದು ಕಳುಹಿಸಿ.',
    ttsUnavailable: 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಕನ್ನಡ ಮಾತನಾಡುವ ಧ್ವನಿ ಲಭ್ಯವಿಲ್ಲ. ಉತ್ತರವನ್ನು ಕೆಳಗೆ ಬರಹದಲ್ಲಿ ತೋರಿಸಲಾಗಿದೆ.',
    saveFailed: 'ದಾಖಲೆ ಉಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  },
  answers: {
    todaySalesSummary: (total, count) => `ಇಂದು ನಿಮ್ಮ ಒಟ್ಟು ಮಾರಾಟ ${total} ಆಗಿದೆ, ಒಟ್ಟು ${count} ಮಾರಾಟ.`,
    todaySalesLine: (total, count) => `ಇಂದಿನ ಮಾರಾಟ: ${total} (${count} ದಾಖಲೆಗಳು)`,
    yesterdaySalesLine: (total, count) => `ನಿನ್ನೆಯ ಮಾರಾಟ: ${total} (${count} ದಾಖಲೆಗಳು)`,
    customerCreditFound: (name, balance) => `${name} ಅವರ ${balance} ಸಾಲ ಬಾಕಿ ಇದೆ.`,
    customerCreditNone: (name) => `${name} ಅವರ ಯಾವುದೇ ಸಾಲ ಬಾಕಿ ಇಲ್ಲ.`,
    allCreditClear: 'ಈಗ ಯಾವುದೇ ಗ್ರಾಹಕರ ಸಾಲ ಬಾಕಿ ಇಲ್ಲ.',
    totalCreditSummary: (total, count, preview) => `ಒಟ್ಟು ${total} ಸಾಲ ${count} ಗ್ರಾಹಕರಿಂದ ಬಾಕಿ ಇದೆ. ${preview}.`,
    customerBalanceLine: (name, balance) => `${name}: ${balance} ಬಾಕಿ`,
    singleStockFound: (name, qty, unit) => `${name} ಈಗ ${qty} ${unit} ಸರಕು ಅಂಗಡಿಯಲ್ಲಿ ಇದೆ.`,
    allStockSummary: (count) => `ನಿಮ್ಮ ಅಂಗಡಿಯಲ್ಲಿ ಈಗ ${count} ಸರಕುಗಳು ಲಭ್ಯವಿವೆ.`,
  },
  saleSavedSpoken: 'ತುಂಬಾ ಒಳ್ಳೆಯದು! ನಿಮ್ಮ ಮಾರಾಟ ಉಳಿಸಲಾಗಿದೆ.',
  stockSavedSpoken: 'ಆಯಿತು! ಹೊಸ ಸರಕು ಸ್ಟಾಕ್‌ಗೆ ಸೇರಿಸಲಾಗಿದೆ.',
  creditSavedSpoken: 'ಆಯಿತು! ಗ್ರಾಹಕರ ಸಾಲ ಉಳಿಸಲಾಗಿದೆ.',
  paymentSavedSpoken: 'ತುಂಬಾ ಒಳ್ಳೆಯದು! ಸಾಲ ಜಮಾ ಉಳಿಸಲಾಗಿದೆ.',
  productAddedSpoken: 'ತುಂಬಾ ಒಳ್ಳೆಯದು! ಹೊಸ ಸರಕು ಪಟ್ಟಿಗೆ ಸೇರಿಸಲಾಗಿದೆ.',
  typeInsteadLabel: 'ಬರೆದು ತಿಳಿಸಿ',
  typePlaceholder: 'ಉದಾ: ನಾನು 5 ಕೆಜಿ ಅಕ್ಕಿ ಮಾರಿದ್ದೇನೆ.',
  sendBtn: 'ಕಳುಹಿಸಿ',
  loadingText: 'ಅವಾಜ್‌ಸಾಥಿ ತೆರೆಯುತ್ತಿದೆ...',
  offlineBadge: 'ಆಫ್‌ಲೈನ್',
};

const BENGALI_COPY: CopyBundle = {
  ...ENGLISH_COPY,
  homeGreeting: 'নমস্কার! আজ দোকানে কী করতে চান?',
  micIdle: 'বলে জানান',
  micListening: 'শুনছি... শেষ হলে থামান',
  micProcessing: 'বুঝছি...',
  micConfirm: 'একবার নিশ্চিত করুন।',
  micSuccess: 'হয়ে গেছে! আপনার হিসাব সেভ হয়েছে।',
  startSpeaking: 'বলা শুরু করুন',
  stopListening: 'থামান',
  retryBtn: 'আবার চেষ্টা করুন',
  youSaidLabel: 'আপনি বলেছেন:',
  liveTranscriptLabel: 'সরাসরি শুনছি:',
  voiceOn: 'আওয়াজ চালু',
  voiceMuted: 'মিউট',
  languageSelectorLabel: 'ভাষা',
  states: {
    ready: 'প্রস্তুত',
    listening: 'শুনছি',
    processing: 'বোঝা হচ্ছে',
    confirming: 'নিশ্চিত করুন',
    saved: 'সেভ হয়েছে',
  },
  confirmYes: 'হ্যাঁ, সেভ করুন',
  confirmNo: 'না, বদলান',
  saveBtn: 'সেভ করুন',
  cancelBtn: 'বাতিল',
  savingLabel: 'সেভ হচ্ছে...',
  trySayingLabel: 'এভাবে বলে দেখুন',
  suggestions: [
    'আজকের বিক্রি কত?',
    'নতুন মাল যোগ করুন',
    'কোন কাস্টমারের বাকি আছে?',
  ],
  shortcuts: {
    sales: 'বিক্রি',
    salesSub: 'বিক্রি লিখুন',
    stock: 'মাল',
    stockSub: 'স্টক যোগ করুন',
    credit: 'বাকি',
    creditSub: 'কাস্টমার হিসাব',
    summary: 'হিসাব',
    summarySub: 'আজকের মোট',
  },
  shortcutSamples: {
    sales: 'আমি ৫ কেজি চাল বিক্রি করেছি।',
    salesPrompt: 'কী বিক্রি করেছেন বলুন, যেমন আমি ৫ কেজি চাল বিক্রি করেছি।',
    stock: '২০ প্যাকেট বিস্কুট এসেছে',
    stockPrompt: 'কোন নতুন মাল এসেছে বলুন।',
    credit: 'রমেশ ৫০০ টাকা বাকি নিয়েছে',
    creditPrompt: 'কাস্টমারের নাম এবং বাকির টাকা বলুন।',
    summaryQuery: 'আজকের বিক্রি কত?',
    addProductPrefill: 'চা পাতা যোগ করুন, ২০ প্যাকেট, ৫০ টাকা',
  },
  nav: {
    home: 'হোম',
    records: 'হিসাব',
    shop: 'সেটিংস',
  },
  homeSummary: {
    ...ENGLISH_COPY.homeSummary,
    title: 'আজকের হিসাব',
    viewAll: 'সব দেখুন',
    todaySales: 'আজকের বিক্রি',
    salesSavedCount: (count) => `${count}টি বিক্রি সেভ হয়েছে`,
    totalCredit: 'মোট বাকি',
    customersCount: (count) => `${count} জন কাস্টমার`,
    shopStock: 'দোকানের মাল',
    allStock: (count) => `সব মাল (${count})`,
  },
  records: {
    ...ENGLISH_COPY.records,
    title: 'দোকানের হিসাব',
    todaySales: 'আজকের বিক্রি',
    yesterdaySales: 'গতকালের বিক্রি',
    totalCredit: 'মোট বাকি',
    filterAll: 'সব',
    filterSales: 'বিক্রি',
    filterStock: 'মাল',
    filterCredit: 'বাকি',
  },
  shop: {
    ...ENGLISH_COPY.shop,
    languageTitle: 'ভাষা নির্বাচন',
    languageHint: 'আওয়াজসাথী এই ভাষাতেই শুনবে, দেখাবে এবং বলবে।',
    voiceMissingLabel: 'এই ব্রাউজারে বাংলা ভয়েস নেই — উত্তর টেক্সটে দেখানো হবে।',
  },
  errors: {
    ...ENGLISH_COPY.errors,
    couldNotHear: 'কোনো ব্যাপার না! আবার বলুন বা নিচে লিখে পাঠান।',
    noSpeechDetected: 'কোনো কথা শোনা যায়নি। মাইকের কাছে স্পষ্ট করে বলুন।',
    micDenied: 'মাইক্রোফোন অনুমতি বন্ধ আছে। ব্রাউজার সেটিংস থেকে চালু করুন বা নিচে লিখুন।',
    ttsUnavailable: 'এই ব্রাউজারে বাংলা বলার ভয়েস উপলব্ধ নেই। উত্তর নিচে টেক্সটে দেওয়া হয়েছে।',
  },
  answers: {
    ...ENGLISH_COPY.answers,
    todaySalesSummary: (total, count) => `আজ আপনার মোট বিক্রি ${total}, মোট ${count}টি বিক্রি।`,
    allCreditClear: 'এখন কোনো কাস্টমারের বাকি নেই।',
  },
  saleSavedSpoken: 'খুব ভালো! আপনার বিক্রি সেভ হয়েছে।',
  stockSavedSpoken: 'হয়ে গেছে! নতুন স্টক যোগ হয়েছে।',
  creditSavedSpoken: 'হয়ে গেছে! কাস্টমারের বাকি সেভ হয়েছে।',
  paymentSavedSpoken: 'খুব ভালো! জমা টাকা সেভ হয়েছে।',
  productAddedSpoken: 'খুব ভালো! নতুন মাল তালিকায় যোগ হয়েছে।',
  typeInsteadLabel: 'লিখে জানান',
  typePlaceholder: 'যেমন: আমি ৫ কেজি চাল বিক্রি করেছি।',
  sendBtn: 'পাঠান',
};

const TAMIL_COPY: CopyBundle = {
  ...ENGLISH_COPY,
  homeGreeting: 'வணக்கம்! இன்று கடையில் என்ன செய்ய வேண்டும்?',
  micIdle: 'பேசி சொல்லுங்கள்',
  micListening: 'கேட்கிறேன்... முடிந்ததும் நிறுத்தவும்',
  micProcessing: 'புரிந்துகொள்கிறேன்...',
  micConfirm: 'ஒருமுறை உறுதிப்படுத்தவும்.',
  micSuccess: 'முடிந்தது! உங்கள் பதிவு சேமிக்கப்பட்டது.',
  startSpeaking: 'பேசத் தொடங்குங்கள்',
  stopListening: 'நிறுத்து',
  retryBtn: 'மீண்டும் முயற்சிக்கவும்',
  youSaidLabel: 'நீங்கள் சொன்னது:',
  liveTranscriptLabel: 'நேரடியாக கேட்கிறது:',
  voiceOn: 'குரல் ஆன்',
  voiceMuted: 'மியூட்',
  languageSelectorLabel: 'மொழி',
  states: {
    ready: 'தயார்',
    listening: 'கேட்கிறது',
    processing: 'செயலாக்கம்',
    confirming: 'உறுதிப்படுத்தல்',
    saved: 'சேமிக்கப்பட்டது',
  },
  confirmYes: 'ஆம், சேமிக்கவும்',
  confirmNo: 'வேண்டாம், மாற்றவும்',
  saveBtn: 'சேமிக்கவும்',
  cancelBtn: 'ரத்து செய்',
  trySayingLabel: 'இப்படி சொல்லிப் பாருங்கள்',
  suggestions: [
    'இன்றைய விற்பனை எவ்வளவு?',
    'புதிய சரக்கு சேர்',
    'எந்த வாடிக்கையாளருக்கு கடன் பாக்கி உள்ளது?',
  ],
  shortcuts: {
    sales: 'விற்பனை',
    salesSub: 'விற்பனை பதிவு',
    stock: 'சரக்கு',
    stockSub: 'ஸ்டாக் சேர்',
    credit: 'கடன்',
    creditSub: 'பாக்கி கணக்கு',
    summary: 'கணக்கு',
    summarySub: 'இன்றைய மொத்தம்',
  },
  shortcutSamples: {
    sales: 'நான் 5 கிலோ அரிசி விற்றேன்',
    salesPrompt: 'என்ன விற்றீர்கள் என்று சொல்லுங்கள்.',
    stock: '20 பாக்கெட் பிஸ்கட் வந்தது',
    stockPrompt: 'எந்த சரக்கு வந்தது என்று சொல்லுங்கள்.',
    credit: 'ரமேஷ் 500 ரூபாய் கடன் வாங்கினார்',
    creditPrompt: 'வாடிக்கையாளர் பெயர் மற்றும் கடன் தொகையை சொல்லுங்கள்.',
    summaryQuery: 'இன்றைய விற்பனை எவ்வளவு?',
    addProductPrefill: 'டீ தூள் சேர், 20 பாக்கெட், 50 ரூபாய்',
  },
  nav: {
    home: 'முகப்பு',
    records: 'பதிவுகள்',
    shop: 'அமைப்புகள்',
  },
  errors: {
    ...ENGLISH_COPY.errors,
    couldNotHear: 'பரவாயில்லை! மீண்டும் சொல்லுங்கள் அல்லது கீழே தட்டச்சு செய்யுங்கள்.',
    ttsUnavailable: 'இந்த உலாவியில் தமிழ் குரல் இல்லை. பதில் கீழே எழுத்தில் காட்டப்பட்டுள்ளது.',
  },
  saleSavedSpoken: 'நன்று! உங்கள் விற்பனை சேமிக்கப்பட்டது.',
  stockSavedSpoken: 'முடிந்தது! புதிய சரக்கு சேர்க்கப்பட்டது.',
  creditSavedSpoken: 'முடிந்தது! வாடிக்கையாளர் கடன் சேமிக்கப்பட்டது.',
  paymentSavedSpoken: 'நன்று! பணம் வரவு சேமிக்கப்பட்டது.',
  productAddedSpoken: 'நன்று! புதிய பொருள் சேர்க்கப்பட்டது.',
  typeInsteadLabel: 'தட்டச்சு செய்யவும்',
  typePlaceholder: 'உதாரணம்: நான் 5 கிலோ அரிசி விற்றேன்',
  sendBtn: 'அனுப்பு',
};

const TELUGU_COPY: CopyBundle = {
  ...ENGLISH_COPY,
  homeGreeting: 'నమస్తే! ఈరోజు దుకాణంలో ఏం చేయాలి?',
  micIdle: 'మాట్లాడి చెప్పండి',
  micListening: 'వింటున్నాను... పూర్తయ్యాక ఆపండి',
  micProcessing: 'అర్థం చేసుకుంటున్నాను...',
  micConfirm: 'ఒకసారి నిర్ధారించండి.',
  micSuccess: 'అయింది! మీ రికార్డు సేవ్ అయింది.',
  startSpeaking: 'మాట్లాడటం ప్రారంభించండి',
  stopListening: 'ఆపండి',
  retryBtn: 'మళ్ళీ ప్రయత్నించండి',
  youSaidLabel: 'మీరు చెప్పింది:',
  liveTranscriptLabel: 'ప్రత్యక్షంగా వింటోంది:',
  voiceOn: 'వాయిస్ ఆన్',
  voiceMuted: 'మ్యూట్',
  languageSelectorLabel: 'భాష',
  states: {
    ready: 'సిద్ధం',
    listening: 'వింటోంది',
    processing: 'ప్రాసెసింగ్',
    confirming: 'నిర్ధారణ',
    saved: 'సేవ్ అయింది',
  },
  confirmYes: 'అవును, సేవ్ చేయండి',
  confirmNo: 'వద్దు, మార్చండి',
  saveBtn: 'సేవ్ చేయండి',
  cancelBtn: 'రద్దు చేయండి',
  trySayingLabel: 'ఇలా చెప్పి చూడండి',
  suggestions: [
    'ఈరోజు అమ్మకాలు ఎంత?',
    'కొత్త సరుకు చేర్చండి',
    'ఏ కస్టమర్ అప్పు బాకీ ఉంది?',
  ],
  shortcuts: {
    sales: 'అమ్మకాలు',
    salesSub: 'అమ్మకం రాయండి',
    stock: 'సరుకు',
    stockSub: 'స్టాక్ చేర్చండి',
    credit: 'అప్పు',
    creditSub: 'బాకీ లెక్క',
    summary: 'లెక్క',
    summarySub: 'ఈరోజు మొత్తం',
  },
  shortcutSamples: {
    sales: 'నేను 5 కిలో బియ్యం అమ్మాను',
    salesPrompt: 'మీరు ఏం అమ్మారో చెప్పండి.',
    stock: '20 ప్యాకెట్ బిస్కెట్ వచ్చింది',
    stockPrompt: 'ఏ కొత్త సరుకు వచ్చిందో చెప్పండి.',
    credit: 'రమేష్ 500 రూపాయలు అప్పు తీసుకున్నారు',
    creditPrompt: 'కస్టమర్ పేరు మరియు అప్పు మొత్తం చెప్పండి.',
    summaryQuery: 'ఈరోజు అమ్మకాలు ఎంత?',
    addProductPrefill: 'టీ పొడి చేర్చండి, 20 ప్యాకెట్, 50 రూపాయలు',
  },
  nav: {
    home: 'హోమ్',
    records: 'రికార్డులు',
    shop: 'సెట్టింగ్స్',
  },
  errors: {
    ...ENGLISH_COPY.errors,
    couldNotHear: 'పర్వాలేదు! మరోసారి చెప్పండి లేదా క్రింద టైప్ చేయండి.',
    ttsUnavailable: 'ఈ బ్రౌజర్‌లో తెలుగు వాయిస్ అందుబాటులో లేదు. సమాధానం క్రింద టెక్స్ట్‌లో ఉంది.',
  },
  saleSavedSpoken: 'చాలా బాగుంది! మీ అమ్మకం సేవ్ అయింది.',
  stockSavedSpoken: 'అయింది! కొత్త సరుకు స్టాక్‌లో చేరింది.',
  creditSavedSpoken: 'అయింది! కస్టమర్ అప్పు సేవ్ అయింది.',
  paymentSavedSpoken: 'చాలా బాగుంది! చెల్లింపు సేవ్ అయింది.',
  productAddedSpoken: 'చాలా బాగుంది! కొత్త సరుకు జాబితాలో చేరింది.',
  typeInsteadLabel: 'టైప్ చేయండి',
  typePlaceholder: 'ఉదాహరణ: నేను 5 కిలో బియ్యం అమ్మాను',
  sendBtn: 'పంపండి',
};

export function getCopy(lang: LanguageCode): CopyBundle {
  switch (lang) {
    case 'hindi':
      return HINDI_COPY;
    case 'english':
      return ENGLISH_COPY;
    case 'kannada':
      return KANNADA_COPY;
    case 'bengali':
      return BENGALI_COPY;
    case 'tamil':
      return TAMIL_COPY;
    case 'telugu':
      return TELUGU_COPY;
    case 'hinglish':
    default:
      return HINGLISH_COPY;
  }
}

export function getLanguageOption(lang: LanguageCode): LanguageOption {
  return (
    LANGUAGE_OPTIONS.find((opt) => opt.code === lang) ??
    LANGUAGE_OPTIONS[LANGUAGE_OPTIONS.length - 1]
  );
}

export function getSpeechLocale(lang: LanguageCode): string {
  return getLanguageOption(lang).speechLocale;
}

export function formatRupees(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return '—';
  }
  return `₹${new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 2,
  }).format(amount)}`;
}
