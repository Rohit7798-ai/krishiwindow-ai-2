import type { AreaUnit, CropId, DistrictId, Lang } from "./types";

export const DISTRICTS: Record<
  DistrictId,
  {
    names: Record<Lang, string>;
    famousCrop: CropId;
    talukas: { id: string; names: Record<Lang, string>; lat: number; lon: number }[];
  }
> = {
  dhule: {
    names: { en: "Dhule", mr: "धुळे", hi: "धुले" },
    famousCrop: "cotton",
    talukas: [
      { id: "dhule", names: { en: "Dhule", mr: "धुळे", hi: "धुले" }, lat: 20.9042, lon: 74.7749 },
      { id: "sakri", names: { en: "Sakri", mr: "साक्री", hi: "साक्री" }, lat: 20.9906, lon: 74.3168 },
      { id: "shirpur", names: { en: "Shirpur", mr: "शिरपूर", hi: "शिरपुर" }, lat: 21.3489, lon: 74.8806 },
      { id: "shindkheda", names: { en: "Shindkheda", mr: "शिंदखेडा", hi: "शिंदखेडा" }, lat: 21.2133, lon: 74.6331 },
    ],
  },
  jalgaon: {
    names: { en: "Jalgaon", mr: "जळगाव", hi: "जलगांव" },
    famousCrop: "banana",
    talukas: [
      { id: "jalgaon", names: { en: "Jalgaon", mr: "जळगाव", hi: "जलगांव" }, lat: 21.0077, lon: 75.5626 },
      { id: "raver", names: { en: "Raver", mr: "रावेर", hi: "रावेर" }, lat: 21.2489, lon: 76.0342 },
      { id: "yawal", names: { en: "Yawal", mr: "यावल", hi: "यावल" }, lat: 21.1678, lon: 75.6989 },
      { id: "bhusawal", names: { en: "Bhusawal", mr: "भुसावळ", hi: "भुसावल" }, lat: 21.0436, lon: 75.7849 },
      { id: "chopda", names: { en: "Chopda", mr: "चोपडा", hi: "चोपडा" }, lat: 21.2464, lon: 75.2974 },
      { id: "chalisgaon", names: { en: "Chalisgaon", mr: "चाळीसगाव", hi: "चालीसगांव" }, lat: 20.4618, lon: 75.0124 },
      { id: "jamner", names: { en: "Jamner", mr: "जामनेर", hi: "जामनेर" }, lat: 20.8086, lon: 75.7745 },
      { id: "pachora", names: { en: "Pachora", mr: "पाचोरा", hi: "पाचोरा" }, lat: 20.6649, lon: 75.3497 },
    ],
  },
  nashik: {
    names: { en: "Nashik", mr: "नाशिक", hi: "नासिक" },
    famousCrop: "onion",
    talukas: [
      { id: "nashik", names: { en: "Nashik", mr: "नाशिक", hi: "नासिक" }, lat: 19.9975, lon: 73.7898 },
      { id: "niphad", names: { en: "Niphad (Lasalgaon)", mr: "निफाड (लासलगाव)", hi: "निफाड (लासलगांव)" }, lat: 20.0757, lon: 74.1091 },
      { id: "malegaon", names: { en: "Malegaon", mr: "मालेगाव", hi: "मालेगांव" }, lat: 20.5579, lon: 74.5089 },
      { id: "sinnar", names: { en: "Sinnar", mr: "सिन्नर", hi: "सिन्नर" }, lat: 19.8453, lon: 73.9985 },
      { id: "yeola", names: { en: "Yeola", mr: "येवला", hi: "येवला" }, lat: 20.0422, lon: 74.4893 },
      { id: "baglan", names: { en: "Baglan (Satana)", mr: "बागलाण (सटाणा)", hi: "बागलाण (सटाणा)" }, lat: 20.5944, lon: 74.2056 },
      { id: "kalwan", names: { en: "Kalwan", mr: "कळवण", hi: "कलवण" }, lat: 20.4892, lon: 74.0199 },
      { id: "chandwad", names: { en: "Chandwad", mr: "चांदवड", hi: "चांदवड" }, lat: 20.3289, lon: 74.2442 },
    ],
  },
};

export const CROPS: Record<CropId, { names: Record<Lang, string>; districtHint: Record<Lang, string> }> = {
  cotton: {
    names: { en: "Cotton", mr: "कापूस", hi: "कपास" },
    districtHint: { en: "Flagship crop for Dhule", mr: "धुळे जिल्ह्याचे प्रमुख पीक", hi: "धुले जिले की प्रमुख फसल" },
  },
  banana: {
    names: { en: "Banana (Grand Naine)", mr: "केळी (ग्रँड नैन)", hi: "केला (ग्रैंड नैन)" },
    districtHint: { en: "Flagship crop for Jalgaon", mr: "जळगाव जिल्ह्याचे प्रमुख पीक", hi: "जलगांव जिले की प्रमुख फसल" },
  },
  onion: {
    names: { en: "Onion", mr: "कांदा", hi: "प्याज" },
    districtHint: { en: "Flagship crop for Nashik", mr: "नाशिक जिल्ह्याचे प्रमुख पीक", hi: "नासिक जिले की प्रमुख फसल" },
  },
};

export const AREA_UNITS: { id: AreaUnit; labels: Record<Lang, string>; toAcres: number }[] = [
  { id: "acre", labels: { en: "Acres", mr: "एकर", hi: "एकड़" }, toAcres: 1 },
  { id: "guntha", labels: { en: "Gunthas (40 = 1 Acre)", mr: "गुंठे (४० = १ एकर)", hi: "गुंठा (40 = 1 एकड़)" }, toAcres: 0.025 },
  { id: "hectare", labels: { en: "Hectares", mr: "हेक्टर", hi: "हेक्टेयर" }, toAcres: 2.47105381 },
  { id: "bigha", labels: { en: "Bigha (MH)", mr: "बिघा", hi: "बीघा" }, toAcres: 0.625 },
];
