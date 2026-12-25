import { DISTRICTS } from "./reference";
import type { DistrictId, FarmContextResponse, Lang, MandiAdvisorResponse } from "./types";

export function formatSignedInr(amount: number): string {
  const absFormatted = Math.abs(amount).toLocaleString("en-IN");
  return amount < 0 ? `-₹${absFormatted}` : `₹${absFormatted}`;
}

export function localizeWeatherAlert(
  alert: FarmContextResponse["weather"]["alerts"][number],
  lang: Lang,
  weather?: FarmContextResponse["weather"]
): { title: string; message: string } {
  if (lang === "en") return { title: alert.title, message: alert.message };

  if (alert.id === "rain_risk_72h") {
    const rain = weather?.rain_next_72h_mm ?? "";
    return lang === "mr"
      ? {
          title: "पुढील ७२ तासांत पावसाचा धोका",
          message: `पुढील ७२ तासांत ${rain} मिमी पावसाचा अंदाज आहे. कापणीचे रक्षण करा आणि शेतात पाण्याचा निचरा ठेवा.`,
        }
      : {
          title: "अगले 72 घंटों में बारिश का खतरा",
          message: `अगले 72 घंटों में ${rain} मिमी बारिश का अनुमान है। फसल और जल निकासी सुरक्षित रखें।`,
        };
  }

  if (alert.id === "heat_stress") {
    const temp = weather?.max_temp_next_3d_c ?? "";
    return lang === "mr"
      ? {
          title: "उष्णतेचा ताण धोका",
          message: `पुढील ३ दिवसांत कमाल तापमान ${temp}°C पर्यंत जाऊ शकते. हलके सिंचन चालू ठेवा.`,
        }
      : {
          title: "गर्मी के तनाव का खतरा",
          message: `अगले 3 दिनों में अधिकतम तापमान ${temp}°C तक जा सकता है। हल्की सिंचाई बनाए रखें।`,
        };
  }

  if (alert.id === "spray_wind_block") {
    const wind = weather?.max_wind_kmh ?? "";
    return lang === "mr"
      ? {
          title: "जास्त वाऱ्यात फवारणी टाळा",
          message: `वाऱ्याचा वेग ${wind} किमी/तास आहे, जो फवारणीच्या सुरक्षित मर्यादेपेक्षा (१५ किमी/तास) जास्त आहे.`,
        }
      : {
          title: "तेज़ हवा में छिड़काव टालें",
          message: `हवा की गति ${wind} किमी/घंटा है, जो छिड़काव की सुरक्षित सीमा (15 किमी/घंटा) से अधिक है।`,
        };
  }

  return { title: alert.title, message: alert.message };
}

const MONTH_MAP: Record<string, Record<Lang, string>> = {
  Jan: { en: "Jan", mr: "जाने", hi: "जन" },
  Feb: { en: "Feb", mr: "फेब्रु", hi: "फर" },
  Mar: { en: "Mar", mr: "मार्च", hi: "मार्च" },
  Apr: { en: "Apr", mr: "एप्रिल", hi: "अप्रैल" },
  May: { en: "May", mr: "मे", hi: "मई" },
  Jun: { en: "Jun", mr: "जून", hi: "जून" },
  Jul: { en: "Jul", mr: "जुलै", hi: "जुल" },
  Aug: { en: "Aug", mr: "ऑग", hi: "अग" },
  Sep: { en: "Sep", mr: "सप्टें", hi: "सित" },
  Oct: { en: "Oct", mr: "ऑक्टो", hi: "अक्टू" },
  Nov: { en: "Nov", mr: "नोव्हें", hi: "नव" },
  Dec: { en: "Dec", mr: "डिसें", hi: "दिस" },
};

export function localizeMonth(label: string, lang: Lang): string {
  return MONTH_MAP[label]?.[lang] ?? label;
}

const DISTRICT_NAMES: Record<string, Record<Lang, string>> = {
  dhule: { en: "Dhule", mr: "धुळे", hi: "धुले" },
  jalgaon: { en: "Jalgaon", mr: "जळगाव", hi: "जलगांव" },
  nashik: { en: "Nashik", mr: "नाशिक", hi: "नासिक" },
};

export function localizeDistrictName(slug: string, lang: Lang): string {
  return DISTRICT_NAMES[slug.toLowerCase()]?.[lang] ?? slug;
}

export function localizeTalukaName(talukaId: string, lang: Lang): string {
  const key = talukaId.toLowerCase();
  for (const dId of Object.keys(DISTRICTS) as DistrictId[]) {
    const found = DISTRICTS[dId].talukas.find((t) => t.id.toLowerCase() === key);
    if (found) return found.names[lang];
  }
  return talukaId;
}

const INPUT_PRODUCT_MAP: Record<string, { mr: string; hi: string }> = {
  "19:19:19 Water-Soluble NPK (25 kg)": { mr: "19:19:19 पाण्यात विरघळणारे NPK (२५ किलो)", hi: "19:19:19 पानी में घुलनशील NPK (25 किग्रा)" },
  "12:61:00 Mono Ammonium Phosphate WS (25 kg)": { mr: "12:61:00 मोनो अमोनियम फॉस्फेट WS (२५ किलो)", hi: "12:61:00 मोनो अमोनियम फॉस्फेट WS (25 किग्रा)" },
  "NPK 12:32:16 Complex (50 kg)": { mr: "NPK 12:32:16 संयुक्त खत (५० किलो)", hi: "NPK 12:32:16 कॉम्प्लेक्स (50 किग्रा)" },
  "Chelated Micronutrient Mix (Zn+Fe+B, 1 kg)": { mr: "चिलेटेड सूक्ष्म अन्नद्रव्य मिश्रण (Zn+Fe+B, १ किलो)", hi: "चिलेटेड सूक्ष्म पोषक मिश्रण (Zn+Fe+B, 1 किग्रा)" },
  "NPK 10:26:26 Complex (50 kg)": { mr: "NPK 10:26:26 संयुक्त खत (५० किलो)", hi: "NPK 10:26:26 कॉम्प्लेक्स (50 किग्रा)" },
  "NPK 19:19:19 Water-Soluble (1 kg)": { mr: "NPK 19:19:19 विद्राव्य खत (१ किलो)", hi: "NPK 19:19:19 घुलनशील (1 किग्रा)" },
  "Potassium Nitrate 13:0:45 (1 kg)": { mr: "पोटॅशियम नायट्रेट 13:0:45 (१ किलो)", hi: "पोटेशियम नाइट्रेट 13:0:45 (1 किग्रा)" },
  "Sulphate of Potash 0:0:50 (1 kg)": { mr: "सल्फेट ऑफ पोटॅश 0:0:50 (१ किलो)", hi: "सल्फेट ऑफ पोटाश 0:0:50 (1 किग्रा)" },
  "Urea (Neem Coated, 45 kg)": { mr: "नीम कोटेड युरिया (४५ किलो)", hi: "नीम कोटेड यूरिया (45 किग्रा)" },
  "DAP 18:46:0 (50 kg)": { mr: "डी.ए.पी. 18:46:0 (५० किलो)", hi: "डी.ए.पी. 18:46:0 (50 किग्रा)" },
  "MOP 0:0:60 Potash (50 kg)": { mr: "एम.ओ.पी. पोटॅश 0:0:60 (५० किलो)", hi: "एम.ओ.पी. पोटाश 0:0:60 (50 किग्रा)" },
  "Trichoderma viride Bio-Fungicide (1 kg)": { mr: "ट्रायकोडर्मा जैविक बुरशीनाशक (१ किलो)", hi: "ट्राइकोडर्मा जैव-फफूंदनाशी (1 किग्रा)" },
  "Chelated Zinc EDTA 12% (500 g)": { mr: "चिलेटेड झिंक EDTA 12% (५०० ग्रॅम)", hi: "चिलेटेड जिंक EDTA 12% (500 ग्राम)" },
  "Neem Oil 1500 ppm (1 L)": { mr: "निंबोळी अर्क / नीम तेल 1500 ppm (१ लिटर)", hi: "नीम तेल 1500 ppm (1 लीटर)" },
  "Azadirachtin 1500 ppm Neem Oil (1 L)": { mr: "निंबोळी अर्क 1500 ppm (१ लिटर)", hi: "नीम तेल 1500 ppm (1 लीटर)" },
};

export function localizeInputProduct(name: string, lang: Lang): string {
  if (lang === "en") return name;
  return INPUT_PRODUCT_MAP[name]?.[lang] ?? name;
}

const MANDI_ACTION_MAP: Record<string, Record<Lang, string>> = {
  SELL: { en: "SELL", mr: "विक्री करा", hi: "बेचें" },
  STORE: { en: "STORE", mr: "साठवा / थांबा", hi: "भंडारण करें" },
  HOLD: { en: "HOLD", mr: "थांबा", hi: "रोकें" },
  PARTIAL_SELL: { en: "PARTIAL SELL", mr: "टप्प्याटप्प्याने विक्री", hi: "आंशिक बिक्री" },
};

export function localizeMandiAction(rec: string, lang: Lang): string {
  const key = rec.toUpperCase();
  return MANDI_ACTION_MAP[key]?.[lang] ?? rec.replace("_", " ");
}

export function localizeMandiRationale(data: MandiAdvisorResponse, lang: Lang): string {
  if (lang === "en") return data.sell_or_store.rationale;
  const best = data.best_mandi;
  const sos = data.sell_or_store;
  const rec = sos.recommendation.toUpperCase();
  const peakM = localizeMonth(sos.peak_month_label, lang);
  const net = best.net_price_per_qtl_inr.toLocaleString("en-IN");
  const transport = best.transport_cost_per_qtl_inr.toLocaleString("en-IN");
  const currAvg = sos.current_month_avg_inr.toLocaleString("en-IN");
  const nextAvg = sos.next_month_avg_inr.toLocaleString("en-IN");
  const peakAvg = sos.peak_month_avg_inr.toLocaleString("en-IN");
  const pct = `${sos.expected_price_change_pct >= 0 ? "+" : ""}${sos.expected_price_change_pct}%`;

  if (rec === "HOLD" || rec === "STORE") {
    return lang === "mr"
      ? `मागील हंगामी सरासरीनुसार पुढील महिन्यात भाव ${pct} ने वाढू शकतात (₹${currAvg} → ₹${nextAvg}/क्विंटल) आणि कमाल भाव ${peakM} मध्ये ₹${peakAvg}/क्विंटल पर्यंत अपेक्षित आहे. शक्य असल्यास कोरड्या व हवेशीर जागी साठवणूक करा.`
      : `पिछले मौसमी औसत के अनुसार अगले महीने भाव ${pct} बढ़ सकते हैं (₹${currAvg} → ₹${nextAvg}/क्विंटल) और शिखर भाव ${peakM} में ₹${peakAvg}/क्विंटल संभावित है। संभव हो तो सूखे व हवादार स्थान पर भंडारण करें।`;
  }

  if (rec === "PARTIAL_SELL") {
    return lang === "mr"
      ? `पुढील महिन्यात ${peakM} च्या कमाल भावाकडे (₹${peakAvg}/क्विंटल) ${pct} मध्यम वाढ अपेक्षित आहे. तातडीच्या खर्चासाठी ५०% माल ${best.name} येथे (निव्वळ ₹${net}/क्विंटल) विक्री करून उर्वरित टप्प्याटप्प्याने विका.`
      : `अगले महीने ${peakM} के शिखर भाव (₹${peakAvg}/क्विंटल) की ओर ${pct} मध्यम बढ़त संभावित है। नकदी जरूरत के लिए 50% उपज ${best.name} में (शुद्ध ₹${net}/क्विंटल) बेचें और बाकी चरणों में बेचें।`;
  }

  return lang === "mr"
    ? `${best.name} येथे आजचा निव्वळ भाव ₹${net}/क्विंटल (वाहतूक खर्च ₹${transport}/क्विंटल वजा करून) आहे. पुढील महिन्याच्या हंगामी सरासरीपेक्षा (₹${nextAvg}/क्विंटल, ${pct}) सध्याचा भाव अनुकूल आहे.`
    : `${best.name} में आज का शुद्ध भाव ₹${net}/क्विंटल (₹${transport}/क्विंटल परिवहन घटाकर) है। अगले महीने के मौसमी औसत (₹${nextAvg}/क्विंटल, ${pct}) की तुलना में वर्तमान भाव अनुकूल है।`;
}

const SCHEME_I18N: Record<string, { name: Record<Lang, string>; benefit: Record<Lang, string> }> = {
  "pm-kisan": {
    name: { en: "PM-KISAN Samman Nidhi", mr: "पीएम-किसान सन्मान निधी", hi: "पीएम-किसान सम्मान निधि" },
    benefit: {
      en: "₹6,000/year in three ₹2,000 DBT installments to eligible landholding farmer families.",
      mr: "पात्र जमीनधारक शेतकरी कुटुंबांना वर्षाला ₹६,००० (तीन ₹२,००० चे हप्ते थेट खात्यात).",
      hi: "पात्र किसान परिवारों को तीन ₹2,000 की किस्तों में ₹6,000/वर्ष DBT सहायता।",
    },
  },
  "pmfby-maharashtra": {
    name: {
      en: "Pradhan Mantri Fasal Bima Yojana (PMFBY - Maharashtra)",
      mr: "प्रधानमंत्री पीक विमा योजना (महाराष्ट्र)",
      hi: "प्रधानमंत्री फसल बीमा योजना (महाराष्ट्र)",
    },
    benefit: {
      en: "Crop insurance at 2% Kharif / 1.5% Rabi / 5% horticulture farmer premium against weather & yield loss.",
      mr: "खरीप २% / रब्बी १.५% / फळबाग ५% हप्त्यावर हवामान व उत्पादन नुकसानीपासून पीक विमा संरक्षण.",
      hi: "खरीफ 2% / रबी 1.5% / बागवानी 5% प्रीमियम पर मौसम व उपज नुकसान का बीमा कवच।",
    },
  },
  "pocra-mh": {
    name: {
      en: "Nanaji Deshmukh Krishi Sanjeevani Prakalp (PoCRA)",
      mr: "नानाजी देशमुख कृषी संजीवनी प्रकल्प (पोकरा)",
      hi: "नानाजी देशमुख कृषि संजीवनी प्रकल्प (PoCRA)",
    },
    benefit: {
      en: "Up to 75–80% subsidy on drip irrigation, shade nets, farm ponds, and onion storage structures.",
      mr: "ठिबक सिंचन, शेडनेट, शेततळे आणि कांदा चाळीसाठी ७५–८०% पर्यंत अनुदान.",
      hi: "ड्रिप सिंचाई, शेडनेट, खेत तालाब और प्याज भंडारण पर 75–80% तक सब्सिडी।",
    },
  },
  "mahadbt-drip-pmksy": {
    name: {
      en: "MahaDBT Per Drop More Crop (Micro-Irrigation)",
      mr: "महाडीबीटी सूक्ष्म सिंचन योजना (ठिबक/तुषार)",
      hi: "महाडीबीटी सूक्ष्म सिंचाई योजना (ड्रिप/स्प्रिंकलर)",
    },
    benefit: {
      en: "45–55% subsidy (up to 80% with state top-up) for drip and sprinkler systems via MahaDBT.",
      mr: "महाडीबीटीद्वारे ठिबक व तुषार संचासाठी ४५–५५% (अतिरिक्त राज्य अनुदानासह ८०% पर्यंत) अनुदान.",
      hi: "महाडीबीटी के माध्यम से ड्रिप व स्प्रिंकलर पर 45–55% (राज्य टॉप-अप सहित 80% तक) सब्सिडी।",
    },
  },
  "bhausaheb-fundkar-horticulture": {
    name: {
      en: "Bhausaheb Fundkar Phalbag Lagvad Yojana",
      mr: "भाऊसाहेब फुंडकर फळबाग लागवड योजना",
      hi: "भाऊसाहेब फुंडकर फलबाग लागवड योजना",
    },
    benefit: {
      en: "Up to 100% planting material and 3-year maintenance subsidy for horticulture & tissue-culture banana.",
      mr: "फळबाग व टिश्यू-कल्चर केळी लागवडीसाठी रोपे व ३ वर्षांच्या देखभालीवर १००% पर्यंत अनुदान.",
      hi: "बागवानी व टिश्यू-कल्चर केला रोपण और 3 साल के रखरखाव पर 100% तक सब्सिडी।",
    },
  },
  "mahadbt-onion-chawl": {
    name: {
      en: "Rashtriya Krishi Vikas Yojana - Onion Storage (Kanda Chawl)",
      mr: "राष्ट्रीय कृषी विकास योजना - कांदा चाळ अनुदान",
      hi: "राष्ट्रीय कृषि विकास योजना - प्याज भंडारण (कांदा चाल)",
    },
    benefit: {
      en: "50% subsidy (up to ₹87,500 per 25 MT unit) for ventilated onion storage structures.",
      mr: "२५ मे.टन क्षमतेच्या कांदा चाळीसाठी ५०% अनुदान (कमाल ₹८७,५०० पर्यंत).",
      hi: "25 मीट्रिक टन प्याज भंडारण संरचना पर 50% सब्सिडी (अधिकतम ₹87,500 तक)।",
    },
  },
};

export function localizeSchemeMeta(
  id: string,
  fallbackName: string,
  fallbackBenefit: string,
  level: string,
  lang: Lang
): { name: string; benefit: string; levelLabel: string } {
  const entry = SCHEME_I18N[id];
  const levelLabel =
    lang === "mr"
      ? level === "central"
        ? "केंद्र शासन"
        : "राज्य शासन"
      : lang === "hi"
      ? level === "central"
        ? "केंद्र सरकार"
        : "राज्य सरकार"
      : level.toUpperCase();
  return {
    name: entry?.name[lang] ?? fallbackName,
    benefit: entry?.benefit[lang] ?? fallbackBenefit,
    levelLabel,
  };
}

const INPUT_CAT_MAP: Record<string, Record<Lang, string>> = {
  fertilizer: { en: "Fertilizer", mr: "खत", hi: "उर्वरक" },
  complex_npk: { en: "Complex NPK", mr: "संयुक्त NPK", hi: "कॉम्प्लेक्स NPK" },
  water_soluble: { en: "Water-soluble", mr: "पाण्यात विरघळणारे", hi: "पानी में घुलनशील" },
  bio_fertilizer: { en: "Bio-fertilizer", mr: "जैव-खत", hi: "जैव-उर्वरक" },
  pesticide: { en: "Crop protection", mr: "पीक संरक्षण", hi: "फसल सुरक्षा" },
  micronutrient: { en: "Micronutrient", mr: "सूक्ष्म अन्नद्रव्य", hi: "सूक्ष्म पोषक" },
  seed: { en: "Seed", mr: "बियाणे", hi: "बीज" },
};

export function localizeInputCategory(cat: string, lang: Lang): string {
  return INPUT_CAT_MAP[cat]?.[lang] ?? cat.replace("_", " ");
}

export function localizeInputUnit(unit: string, lang: Lang): string {
  if (lang === "en") return unit;
  return unit
    .replace(/\bkg pack\b/gi, lang === "mr" ? "किलो पॅक" : "किलो पैक")
    .replace(/\bkg bag\b/gi, lang === "mr" ? "किलो गोणी" : "किलो बोरी")
    .replace(/\bL bottle\b/gi, lang === "mr" ? "लिटर बाटली" : "लीटर बोतल")
    .replace(/\bml bottle\b/gi, lang === "mr" ? "मिली बाटली" : "मिली बोतल");
}

const DISEASE_TEXT_MAP: Record<string, { mr: string; hi: string }> = {
  // Banana: Sigatoka
  "Pale yellow streaks parallel to leaf veins turning brown/black with yellow halos": {
    mr: "पानांच्या शिरांना समांतर फिकट पिवळ्या रेषा पडून त्या तपकिरी/काळ्या होतात आणि भोवती पिवळे वलय दिसते",
    hi: "पत्तियों की नसों के समानांतर हल्की पीली धारियाँ भूरी/काली होकर चारों ओर पीला घेरा बनाती हैं",
  },
  "Premature drying of older leaves during humid weather": {
    mr: "दमट हवामानात जुनी पाने वेळेआधीच वाळू लागतात",
    hi: "नमी वाले मौसम में पुरानी पत्तियाँ समय से पहले सूखने लगती हैं",
  },
  "Prune and safely remove severely infected lower leaves to improve airflow.": {
    mr: "हवा खेळती राहण्यासाठी जास्त रोगट झालेली खालची पाने कापून शेताबाहेर नष्ट करा.",
    hi: "हवा के प्रवाह के लिए अत्यधिक संक्रमित निचली पत्तियों को काटकर खेत से बाहर नष्ट करें।",
  },
  "Ensure field drainage to reduce humidity around the canopy.": {
    mr: "बागेतील आर्द्रता कमी करण्यासाठी पाण्याचा योग्य निचरा करा.",
    hi: "बाग में नमी कम करने के लिए उचित जल निकासी सुनिश्चित करें।",
  },
  "Contact local KVK Mamurabad (Jalgaon) for approved fungicide rotation.": {
    mr: "शिफारस केलेल्या बुरशीनाशकांच्या फवारणीसाठी स्थानिक KVK ममुराबाद (जळगाव) यांच्याशी संपर्क साधा.",
    hi: "अनुमोदित फफूंदनाशी चक्र के लिए स्थानीय KVK ममुराबाद (जलगांव) से संपर्क करें।",
  },
  "Did these spots appear after continuous rain or high morning dew?": {
    mr: "सततचा पाऊस किंवा सकाळच्या जास्त दवामुळे हे ठिपके दिसू लागले का?",
    hi: "क्या ये धब्बे लगातार बारिश या सुबह की अधिक ओस के बाद दिखे हैं?",
  },
  "Are older lower leaves drying from the margins inward?": {
    mr: "जुनी खालची पाने कडांपासून आतपर्यंत वाळत आहेत का?",
    hi: "क्या पुरानी निचली पत्तियाँ किनारों से अंदर की ओर सूख रही हैं?",
  },

  // Banana: Panama wilt
  "Yellowing of older leaves starting from margins and collapsing at petiole": {
    mr: "जुन्या पानांच्या कडा पिवळ्या पडून पान देठाजवळ मोडून खाली लोंबकळते",
    hi: "पुरानी पत्तियाँ किनारों से पीली पड़कर डंठल के पास से टूटकर नीचे लटक जाती हैं",
  },
  "Reddish-brown vascular discoloration inside cut pseudostem": {
    mr: "खोड कापल्यास आत लालसर-तपकिरी रंगाच्या रेषा/चट्टे दिसतात",
    hi: "तना काटने पर अंदर लाल-भूरे रंग की धारियाँ दिखाई देती हैं",
  },
  "Isolate affected plants; do not move soil or irrigation water from infected patches to healthy rows.": {
    mr: "रोगट झाडे वेगळी करा; रोगट भागातील माती किंवा पाणी निरोगी रांगेत जाऊ देऊ नका.",
    hi: "संक्रमित पौधों को अलग करें; प्रभावित हिस्से की मिट्टी या पानी स्वस्थ कतारों में न जाने दें।",
  },
  "Uproot and destroy confirmed infected mats away from the field.": {
    mr: "खात्री झालेली रोगट झाडे मुळासकट उपटून शेतापासून दूर नष्ट करा.",
    hi: "पुष्ट संक्रमित पौधों को जड़ सहित उखाड़कर खेत से दूर नष्ट करें।",
  },
  "Consult KVK Mamurabad / Agriculture Officer for Trichoderma-based soil management in neighboring plants.": {
    mr: "शेजारील निरोगी झाडांसाठी ट्रायकोडर्मा वापराबाबत KVK ममुराबाद किंवा कृषी अधिकाऱ्यांचा सल्ला घ्या.",
    hi: "पास के पौधों में ट्राइकोडर्मा आधारित मिट्टी प्रबंधन हेतु KVK ममुराबाद या कृषि अधिकारी से सलाह लें।",
  },
  "Do yellowed leaves hang down like a skirt around the stem?": {
    mr: "पिवळी पडलेली पाने खोडाभोवती खाली लोंबकळत आहेत का?",
    hi: "क्या पीली पत्तियाँ तने के चारों ओर नीचे लटक रही हैं?",
  },
  "Is there brownish discoloration inside the pseudostem?": {
    mr: "खोडाच्या आत तपकिरी रंगाचे डाग दिसत आहेत का?",
    hi: "क्या तने के अंदर भूरे रंग का धब्बा दिखाई दे रहा है?",
  },

  // Cotton: Pink bollworm
  "Rosette flowers (petals fail to open fully)": {
    mr: "डोमकळी फुले (पाकळ्या पूर्ण न उमलता बंद राहतात)",
    hi: "रोसेट फूल (पंखुड़ियाँ पूरी तरह नहीं खुलतीं)",
  },
  "Pin-hole entry marks on green bolls and stained lint inside": {
    mr: "हिरव्या बोंडांवर बारीक छिद्र आणि आत खराब झालेला कापूस",
    hi: "हरे टिंडों पर सुई जैसे छेद और अंदर दागदार रुई",
  },
  "Collect and destroy rosette flowers and fallen squares.": {
    mr: "डोमकळी फुले व गळालेल्या पात्या गोळा करून नष्ट करा.",
    hi: "रोसेट फूल और गिरी हुई कलियाँ इकट्ठा करके नष्ट करें।",
  },
  "Install pheromone traps at 2/acre for monitoring and mass trapping.": {
    mr: "निरीक्षण व नर पतंग पकडण्यासाठी एकरी २ कामगंध सापळे (फेरोमोन ट्रॅप) लावा.",
    hi: "निगरानी और कीट पकड़ने के लिए 2 फेरोमोन ट्रैप प्रति एकड़ लगाएँ।",
  },
  "Follow MPKV Rahuri / ICAR-CICR ETL-based spray advisory via your local Krishi Vigyan Kendra.": {
    mr: "आर्थिक नुकसान पातळीनुसार (ETL) फवारणीसाठी स्थानिक KVK किंवा MPKV राहुरी सल्ल्याचे पालन करा.",
    hi: "MPKV राहुरी / ICAR-CICR की आर्थिक क्षति सीमा (ETL) आधारित छिड़काव सलाह के लिए KVK से संपर्क करें।",
  },
  "Do you see rosette-shaped closed flowers or pink larvae inside cut bolls?": {
    mr: "बंद डोमकळी फुले किंवा बोंड फोडल्यास आत गुलाबी अळी दिसते का?",
    hi: "क्या बंद रोसेट फूल या टिंडा काटने पर अंदर गुलाबी सुंडी दिखती है?",
  },
  "Are pheromone traps catching more than 8 moths per night for 3 consecutive days?": {
    mr: "सलग ३ दिवस कामगंध सापळ्यात प्रति रात्र ८ पेक्षा जास्त पतंग आढळत आहेत का?",
    hi: "क्या लगातार 3 दिनों तक फेरोमोन ट्रैप में प्रति रात 8 से अधिक पतंगे पकड़े जा रहे हैं?",
  },

  // Cotton: Leaf curl / sucking pests
  "Upward or downward curling of leaf margins with yellowing/reddening": {
    mr: "पानांच्या कडा वर किंवा खाली वळणे आणि पाने पिवळी/लालसर पडणे",
    hi: "पत्तियों के किनारों का ऊपर या नीचे मुड़ना और पीला/लाल पड़ना",
  },
  "Sticky honeydew on leaves or tiny nymphs on leaf underside": {
    mr: "पानांवर चिकट गोड दव किंवा पानांच्या मागील बाजूस बारीक किडीची पिल्ले",
    hi: "पत्तियों पर चिपचिपा पदार्थ या पत्ती के निचले हिस्से में छोटे कीट",
  },
  "Place 6–8 yellow sticky traps per acre.": {
    mr: "एकरी ६–८ पिवळे चिकट सापळे लावा.",
    hi: "प्रति एकड़ 6–8 पीले चिपचिपे ट्रैप लगाएँ।",
  },
  "Avoid unnecessary broad-spectrum sprays that kill ladybird beetles.": {
    mr: "मित्र कीटक (लेडीबर्ड बीटल) नष्ट करणारी अनावश्यक तीव्र कीटकनाशक फवारणी टाळा.",
    hi: "मित्र कीट (लेडीबर्ड बीटल) को मारने वाले अनावश्यक तीव्र छिड़काव से बचें।",
  },
  "Consult local KVK / Agriculture Officer if population crosses economic threshold (2 nymphs/leaf).": {
    mr: "किडींची संख्या प्रति पान २ पेक्षा जास्त झाल्यास स्थानिक KVK किंवा कृषी अधिकाऱ्यांचा सल्ला घ्या.",
    hi: "यदि कीट संख्या 2 प्रति पत्ती से अधिक हो जाए तो स्थानीय KVK / कृषि अधिकारी से सलाह लें।",
  },
  "Are tiny green hoppers or white flies visible when you gently shake the plant?": {
    mr: "झाड हळूवार हलवल्यास बारीक हिरवे तुडतुडे किंवा पांढरी माशी उडताना दिसते का?",
    hi: "पौधे को हल्के से हिलाने पर क्या छोटे हरे फुदके या सफेद मक्खी दिखती है?",
  },
  "Is curling mostly on young upper leaves?": {
    mr: "पाने वळणे प्रामुख्याने वरच्या कोवळ्या पानांवर दिसत आहे का?",
    hi: "क्या पत्तियों का मुड़ना मुख्यतः ऊपर की नई पत्तियों पर है?",
  },

  // Onion: Purple blotch
  "Small white sunken spots enlarging into purplish-brown lesions with yellow margins": {
    mr: "पानांवर लहान पांढरे खोलगट ठिपके पडून ते पिवळ्या कडांचे जांभळट-तपकिरी डाग होतात",
    hi: "पत्तियों पर छोटे सफेद धँसे हुए धब्बे जो पीले किनारों वाले बैंगनी-भूरे घावों में बदलते हैं",
  },
  "Tip dieback and broken leaves in humid weather": {
    mr: "दमट हवामानात पातींचे शेंडे वाळून पाने मोडून पडतात",
    hi: "नमी वाले मौसम में पत्तियों के सिरे सूखकर टूट जाते हैं",
  },
  "Stop overhead irrigation and improve field drainage.": {
    mr: "तुषार सिंचन थांबवा आणि शेतात पाण्याचा योग्य निचरा करा.",
    hi: "ऊपरी सिंचाई रोकें और खेत में जल निकासी सुधारें।",
  },
  "Remove heavily blighted leaves if localized.": {
    mr: "रोग मर्यादित भागात असल्यास जास्त खराब झालेली पाने काढून टाका.",
    hi: "यदि रोग सीमित क्षेत्र में है तो अत्यधिक झुलसी पत्तियाँ हटा दें।",
  },
  "Consult local KVK / ICAR-DOGR advisory for recommended fungicide rotation.": {
    mr: "शिफारस केलेल्या बुरशीनाशक फवारणीसाठी स्थानिक KVK किंवा ICAR-DOGR सल्ला घ्या.",
    hi: "अनुशंसित फफूंदनाशी चक्र के लिए स्थानीय KVK / ICAR-DOGR से सलाह लें।",
  },
  "Do the lesions have a purplish center with a yellow ring around them?": {
    mr: "डागांच्या मध्यभागी जांभळट रंग आणि भोवती पिवळी कडा आहे का?",
    hi: "क्या धब्बों के बीच में बैंगनी रंग और चारों ओर पीला घेरा है?",
  },
  "Was there fog, dew, or light rain in the last 3–5 days?": {
    mr: "मागील ३–५ दिवसांत धुके, दव किंवा हलका पाऊस झाला होता का?",
    hi: "क्या पिछले 3–5 दिनों में कोहरा, ओस या हल्की बारिश हुई थी?",
  },

  // Onion: Thrips
  "Silvery-white blotches or streaks on leaves": {
    mr: "पातींवर चंदेरी-पांढरे चट्टे किंवा रेषा दिसणे",
    hi: "पत्तियों पर चाँदी जैसे सफेद धब्बे या धारियाँ",
  },
  "Curling/twisting of young central leaves and stunted bulb growth": {
    mr: "मधली कोवळी पात पिळवटणे आणि कांद्याची वाढ खुंटणे",
    hi: "बीच की नई पत्तियों का मुड़ना/ऐंठना और कंद की वृद्धि रुकना",
  },
  "Install blue sticky traps at 6–8/acre and plant 2 rows of maize as a barrier crop around the plot.": {
    mr: "एकरी ६–८ निळे चिकट सापळे लावा आणि शेताभोवती मक्याच्या २ रांगा सापळा पीक म्हणून लावा.",
    hi: "प्रति एकड़ 6–8 नीले चिपचिपे ट्रैप लगाएँ और खेत के चारों ओर मक्का की 2 कतारें लगाएँ।",
  },
  "Avoid spraying during high wind (>15 km/h).": {
    mr: "जास्त वाऱ्यात (>१५ किमी/तास) फवारणी करणे टाळा.",
    hi: "तेज़ हवा (>15 किमी/घंटा) के दौरान छिड़काव से बचें।",
  },
  "Contact local KVK for threshold-based spray guidance.": {
    mr: "आर्थिक नुकसान पातळीनुसार फवारणी मार्गदर्शनासाठी स्थानिक KVK शी संपर्क साधा.",
    hi: "सीमा-आधारित छिड़काव मार्गदर्शन के लिए स्थानीय KVK से संपर्क करें।",
  },
  "Do leaves look silvery or twisted near the base?": {
    mr: "बुडाजवळील पाने चंदेरी किंवा पिळवटलेली दिसत आहेत का?",
    hi: "क्या तने के पास की पत्तियाँ चाँदी जैसी या मुड़ी हुई दिखती हैं?",
  },
  "Has the weather been dry and warm?": {
    mr: "सध्या हवामान कोरडे आणि उष्ण राहिले आहे का?",
    hi: "क्या मौसम सूखा और गर्म रहा है?",
  },
};

export function localizeDiseaseText(text: string, lang: Lang): string {
  if (lang === "en") return text;
  const hit = DISEASE_TEXT_MAP[text.trim()];
  if (hit) return hit[lang];
  if (text.includes("never spray chemical dosages without checking")) {
    return lang === "mr"
      ? "लेबल किंवा स्थानिक KVK तज्ज्ञांशी तपासल्याशिवाय रासायनिक फवारणीचे प्रमाण ठरवू नका."
      : "लेबल या स्थानीय KVK विशेषज्ञ से जाँच किए बिना रासायनिक छिड़काव की मात्रा तय न करें।";
  }
  return text;
}
