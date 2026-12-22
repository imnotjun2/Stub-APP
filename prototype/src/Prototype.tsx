import hotelCatalog from "./hotel-cards.json";
import {
  ArchiveIcon,
  CameraIcon,
  CardStackPlusIcon,
  CheckCircledIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  Cross2Icon,
  DashboardIcon,
  DotsHorizontalIcon,
  DownloadIcon,
  DrawingPinIcon,
  HomeIcon,
  ImageIcon,
  ListBulletIcon,
  LockClosedIcon,
  MagicWandIcon,
  MixerHorizontalIcon,
  MobileIcon,
  MoonIcon,
  DesktopIcon,
  PaperPlaneIcon,
  Pencil2Icon,
  PersonIcon,
  PlusIcon,
  ReaderIcon,
  SunIcon,
  TrashIcon,
} from "@radix-ui/react-icons";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  BottomSheet,
  Carousel,
  KeyboardInput,
  KeyboardTextarea,
  MobileScroll,
  useKeyboard,
} from "./mobile";

type MainTab = "home" | "trips" | "wall" | "profile";
type Page = MainTab | "import" | "review" | "detail" | "tripBook";
type Locale = "zh" | "en";
type ThemeSetting = "system" | "light" | "dark";
type CategoryId = "movie" | "show" | "flight" | "train" | "travel" | "exhibition" | "food" | "shopping" | "hotel" | "other";
type TravelSubtype = "flight" | "train" | "unknown";
type MediaRole = "ticket" | "memory-photo" | "poster" | "trip-cover";

type MovieDetails = {
  kind: "movie";
  showtime?: string;
  filmTitle: string;
  cinema: string;
  hall: string;
  seat: string;
  formatIds: string[];
};

type FlightDetails = {
  kind: "flight";
  airline: string;
  airlineCode: string;
  flightNumber: string;
  boarding?: string;
  gate?: string;
  aircraft: string;
  cabin: string;
  seat: string;
  departure: string;
  arrival: string;
  departureTime: string;
  arrivalTime: string;
};

type TrainDetails = {
  kind: "train";
  operator: string;
  trainNumber: string;
  seatClass: string;
  coach: string;
  seat: string;
  departure: string;
  arrival: string;
  departureTime: string;
};

type GenericDetails = {
  kind: "generic";
  location: string;
  hotelBrand?: string;
  amount?: string;
  item?: string;
};

type StubDetails = MovieDetails | FlightDetails | TrainDetails | GenericDetails;

type StubRecord = {
  schemaVersion: 2;
  id: string;
  source: "user" | "sample";
  title: string;
  titleEn?: string;
  occurredOn: string;
  category: CategoryId;
  subtype?: TravelSubtype;
  note: string;
  noteEn?: string;
  tags: string[];
  primaryMediaId: string;
  attachmentIds: string[];
  posterMediaId?: string;
  details: StubDetails;
  createdAt: string;
  updatedAt: string;
};

type MediaAsset = {
  id: string;
  role: MediaRole;
  source: "upload" | "bundled";
  blob?: Blob;
  url?: string;
  name?: string;
  createdAt: string;
};

type TripBook = {
  id: string;
  source: "user" | "sample";
  title: string;
  titleEn?: string;
  startDate: string;
  endDate: string;
  route: string;
  routeEn?: string;
  note: string;
  noteEn?: string;
};

type TripItem = {
  id: string;
  tripId: string;
  stubId: string;
  order: number;
  day: number;
  caption: string;
  rotation: number;
  scale: number;
};

type LegacyStub = {
  id: string;
  title: string;
  date: string;
  type: "电影" | "旅行" | "展览" | "餐饮" | "购物" | "其他";
  note: string;
  image: string;
  userCreated?: boolean;
};

type PendingMedia = {
  id: string;
  role: MediaRole;
  blob: Blob;
  preview: string;
  name: string;
  ownsPreview: boolean;
};

type DraftStub = {
  editingId: string | null;
  originalTripId?: string;
  originalAttachmentIds: string[];
  originalPosterMediaId?: string;
  title: string;
  date: string;
  category: CategoryId;
  subtype: TravelSubtype;
  note: string;
  tags: string[];
  tagInput: string;
  primary: PendingMedia | null;
  attachments: PendingMedia[];
  poster: PendingMedia | null;
  useSuggestedPoster: boolean;
  movieFormats: string[];
  hotelBrand: string;
  amount: string;
  item: string;
  movieCinema: string;
  showtime: string;
  movieHall: string;
  movieSeat: string;
  airline: string;
  airlineCode: string;
  flightNumber: string;
  aircraft: string;
  cabin: string;
  boarding: string;
  gate: string;
  flightSeat: string;
  departure: string;
  arrival: string;
  departureTime: string;
  arrivalTime: string;
  trainOperator: string;
  trainNumber: string;
  trainClass: string;
  trainCoach: string;
  trainSeat: string;
  location: string;
  tripId: string;
};

type LibraryState = {
  db: IDBDatabase;
  records: StubRecord[];
  media: MediaAsset[];
  trips: TripBook[];
  tripItems: TripItem[];
  migrated: number;
  customTags: string[];
  sampleTags: Record<string, string[]>;
};

const SAMPLE_TAG_KEY = "sample-tags-v1";
const LEGACY_KEY = "stub-demo-user-entries-v1";
const DB_NAME = "stub-demo";
const DB_VERSION = 1;
const MIGRATION_KEY = "migration.stub-v1.complete";
const THEME_KEY = "stub-demo-theme-v2";
const LOCALE_KEY = "stub-demo-locale-v2";

const categoryIds: CategoryId[] = ["movie", "show", "flight", "train", "food", "exhibition", "shopping", "hotel", "other", "travel"];
const browseCategories = ["all", ...categoryIds.filter((id) => id !== "travel")] as const;
const movieFormats = ["imax", "dolby-cinema", "cinity", "4dx"];
const suggestedTags = [
  { id: "tag.4k-restoration", zh: "4K 修复", en: "4K restoration" },
  { id: "tag.concert", zh: "演唱会", en: "Concert" },
  { id: "tag.k-pop", zh: "K-pop", en: "K-pop" },
  { id: "tag.rerelease", zh: "重映", en: "Re-release" },
  { id: "tag.premiere", zh: "首映", en: "Premiere" },
  { id: "tag.with-friends", zh: "和朋友", en: "With friends" },
  { id: "tag.solo-trip", zh: "独自出发", en: "Solo trip" },
  { id: "tag.rainy-day", zh: "雨天", en: "Rainy day" },
  { id: "tag.rewatch", zh: "值得重温", en: "Rewatch" },
  { id: "tag.delicious", zh: "好吃", en: "Delicious" },
] as const;

const localPosterCandidates = [
  {
    mediaId: "media-seed-movie-poster",
    src: "/stub-assets/movie-poster-pentagram.jpg",
    titleZh: "名侦探柯南：百万美元的五棱星",
    titleEn: "Detective Conan: The Million-dollar Pentagram",
    aliases: ["名侦探柯南", "百万美元的五棱星", "detective conan", "million dollar pentagram", "million-dollar pentagram"],
  },
] as const;

const bundledAirlineLogos: Record<string, string> = {
  CX: "/stub-assets/airline-cx.png",
  AF: "/stub-assets/airline-af.png",
  QR: "/stub-assets/airline-qr.png",
  JL: "/stub-assets/airline-jl.png",
  MU: "/stub-assets/airline-mu.png",
  CA: "/stub-assets/airline-ca.png",
  CZ: "/stub-assets/airline-cz.png",
};

function posterCandidateFor(title: string) {
  const normalized = title.trim().toLocaleLowerCase().replace(/[：:·・—–_]/g, " ").replace(/\s+/g, " ");
  if (!normalized) return null;
  return localPosterCandidates.find((candidate) => candidate.aliases.some((alias) => normalized.includes(alias))) ?? null;
}

function airlineLogoFor(code: string) {
  return bundledAirlineLogos[code.trim().toUpperCase()] ?? null;
}

function getLocalDate() {
  const today = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(today);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function makeEmptyDraft(): DraftStub {
  return {
    editingId: null,
    originalAttachmentIds: [],
    originalPosterMediaId: undefined,
    title: "",
    date: getLocalDate(),
    category: "other",
    subtype: "unknown",
    note: "",
    tags: [],
    tagInput: "",
    primary: null,
    attachments: [],
    poster: null,
    useSuggestedPoster: true,
    movieFormats: [],
    hotelBrand: "其他酒店", amount: "", item: "",
    movieCinema: "",
    showtime: "",
    movieHall: "",
    movieSeat: "",
    airline: "",
    airlineCode: "",
    flightNumber: "",
    aircraft: "",
    cabin: "",
    boarding: "",
    gate: "",
    flightSeat: "",
    departure: "",
    arrival: "",
    departureTime: "",
    arrivalTime: "",
    trainOperator: "",
    trainNumber: "",
    trainClass: "",
    trainCoach: "",
    trainSeat: "",
    location: "",
    tripId: "",
  };
}

// Only flattened display copies belong here. Do not attach demo records to the Tokyo book.
const screeningAliases: Record<string, string[]> = {
  "seed-screening-odyssey": ["奧德賽", "CGV 上海白玉兰广场", "CGV Shanghai White Magnolia Plaza"],
  "seed-screening-project-hail-mary": ["挽救計畫", "挽救計劃", "杜比視界", "Dolby Vision", "Shenzhen MixC"],
  "seed-screening-perfect-blue": ["藍色恐怖", "4K修复", "4K修復", "香港", "Hong Kong"],
  "seed-screening-aespa": ["SYNK : aeXIS LINE", "SYNK aeXIS LINE", "亞洲國際博覽館", "演出", "演唱會", "香港", "Hong Kong", "Kpop"],
};

const scanDetails: Pick<StubRecord, "id" | "title" | "titleEn" | "occurredOn" | "note" | "noteEn" | "category" | "tags" | "details">[] = [
  {
    id: "seed-odyssey", title: "奥德赛", titleEn: "The Odyssey", occurredOn: "2026-08-15",
    note: "在 CGV上海白玉兰广场，用 IMAX 看奥德赛的归途。", noteEn: "The Odyssey in IMAX at CGV Shanghai Magnolia Plaza.",
    category: "movie", tags: ["format:imax"],
    details: { kind: "movie", cinema: "CGV 上海白玉兰广场", filmTitle: "", showtime: "15:55", hall: "1号 IMAX厅", seat: "9排6号", formatIds: ["imax"] },
  },
  {
    id: "seed-project-hail-mary", title: "挽救计划", titleEn: "Project Hail Mary", occurredOn: "2026-03-31",
    note: "深圳万象城 · 杜比影院。票面印着「杜比视界」。", noteEn: "Dolby Cinema at Shenzhen MixC. The ticket reads Dolby Vision.",
    category: "movie", tags: ["format:dolby-cinema"],
    details: { kind: "movie", cinema: "万象影城深圳万象城店", filmTitle: "", showtime: "13:20", hall: "1号杜比影院", seat: "13排9座", formatIds: ["dolby-cinema"] },
  },
  {
    id: "seed-perfect-blue", title: "蓝色恐怖", titleEn: "Perfect Blue", occurredOn: "2026-03-01",
    note: "在 K11 Art House 看的 4K 修复版。", noteEn: "The 4K restoration at K11 Art House.",
    category: "movie", tags: ["tag.4k-restoration"],
    details: { kind: "movie", cinema: "MCL · K11 Art House", filmTitle: "", showtime: "14:00", hall: "White Box/HSE4", seat: "E-8", formatIds: [] },
  },
  {
    id: "seed-aespa", title: "aespa · SYNK aeXIS LINE", occurredOn: "2026-02-07",
    note: "在香港亚洲国际博览馆留下的一张演唱会票根。", noteEn: "A concert stub from AsiaWorld-Arena in Hong Kong.",
    category: "show", tags: ["tag.concert", "tag.k-pop"],
    details: { kind: "generic", location: "AsiaWorld-Arena · Hong Kong" },
  },
];
const scannedSamples = scanDetails.map<StubRecord>(ticket => ({
  ...ticket, id: ticket.id.replace("seed-", "seed-screening-"), schemaVersion: 2, source: "sample", primaryMediaId: ticket.id.replace("seed-", "media-screening-"),
  attachmentIds: [], createdAt: ticket.occurredOn, updatedAt: ticket.occurredOn,
}));

const hotelTemplates = [
  ["sanya", "三亚傲途格", "Autograph Collection, Sanya", "傲途格精选", "三亚", "2026-07-19"],
  ["beijing", "北京瑞士酒店", "Swissôtel Beijing", "瑞士酒店", "北京", "2026-05-12"],
  ["tokyo", "东京艾迪逊", "The Tokyo EDITION", "艾迪逊", "东京", "2026-04-08"],
  ["kyoto", "京都柏悦", "Park Hyatt Kyoto", "柏悦", "京都", "2026-04-04"],
].map(([slug, title, titleEn, hotelBrand, location, occurredOn]) => ({
  id: "sample-hotel-" + slug, title, titleEn, occurredOn, category: "hotel" as const,
  details: { kind: "generic" as const, location, hotelBrand },
}));

const airlineSearchNames: Record<string, string> = {
  JL: "日航 日本航空 羽田 浦东", AF: "法航 法国航空 浦东 戴高乐", QR: "卡航 卡塔尔航空 希思罗",
};
const flightTemplates = [
  { airlineCode:"JL", airline:"Japan Airlines", departure:"HND", arrival:"PVG", title:"东京 → 上海", titleEn:"Tokyo → Shanghai", occurredOn:"2026-04-11",
    flightNumber:"JL085", aircraft:"Boeing 787-8", cabin:"economy", seat:"32A", boarding:"13:10", gate:"112", departureTime:"13:45", arrivalTime:"16:05" },
  { airlineCode:"AF", airline:"Air France", departure:"PVG", arrival:"CDG", title:"上海 → 巴黎", titleEn:"Shanghai → Paris", occurredOn:"2026-06-02",
    flightNumber:"AF117", aircraft:"Airbus A350-900", cabin:"premium", seat:"12K", boarding:"10:05", gate:"D76", departureTime:"10:50", arrivalTime:"18:20" },
  { airlineCode:"QR", airline:"Qatar Airways", departure:"LHR", arrival:"DOH", title:"伦敦 → 多哈", titleEn:"London → Doha", occurredOn:"2026-06-14",
    flightNumber:"QR008", aircraft:"Airbus A380-800", cabin:"business", seat:"04A", boarding:"08:15", gate:"B44", departureTime:"09:00", arrivalTime:"17:40" },
].map(({title, titleEn, occurredOn, ...flight}) => ({
  id: "sample-flight-" + flight.airlineCode, title, titleEn, occurredOn, category: "flight" as const,
  details: { kind: "flight" as const, ...flight },
}));

const templateSamples = [...hotelTemplates, ...flightTemplates].map<StubRecord>(ticket => ({
  ...ticket, schemaVersion: 2, source: "sample", primaryMediaId: "", note: "", tags: [],
  attachmentIds: [], createdAt: ticket.occurredOn, updatedAt: ticket.occurredOn,
}));

const seedMedia: MediaAsset[] = [
  ...scannedSamples.map<MediaAsset>(record => ({
    id: record.primaryMediaId, role: "ticket", source: "bundled", createdAt: record.createdAt,
    url: "/stub-assets/scans/" + record.id.slice("seed-screening-".length) + ".jpg",
  })),
  {
    id: "media-seed-movie-poster",
    role: "poster",
    source: "bundled",
    url: "/stub-assets/movie-poster-pentagram.jpg",
    createdAt: "2026-08-10T12:00:00.000Z",
  },
];

const legacySeedTrip: TripBook = {
  id: "trip-hokkaido",
  source: "user",
  title: "札幌 · 2026 夏",
  titleEn: "Sapporo · Summer 2026",
  startDate: "2026-08-03",
  endDate: "2026-08-10",
  route: "上海—札幌",
  routeEn: "Shanghai—Sapporo",
  note: "",
};

const tokyoTickets: Array<Pick<StubRecord, "title" | "titleEn" | "category" | "subtype" | "details" | "note" | "noteEn"> & {
  photo: string;
  day: number;
}> = [
  {
    photo: "cx520", day: 1, category: "travel", subtype: "flight",
    title: "香港国际 → 东京成田", titleEn: "Hong Kong → Tokyo Narita",
    note: "从香港飞成田，开始东京的六天。", noteEn: "From Hong Kong to Narita, the first day of a six-day trip.",
    details: { kind: "flight", airline: "Cathay Pacific", airlineCode: "CX", flightNumber: "CX520", aircraft: "", cabin: "economy", seat: "68A", boarding: "10:00", departure: "HKG", arrival: "NRT", departureTime: "10:30", arrivalTime: "" },
  },
  {
    photo: "city-view", day: 2, category: "exhibition",
    title: "六本木 Tokyo City View", titleEn: "Tokyo City View, Roppongi",
    note: "从六本木的 52 楼看东京。", noteEn: "Tokyo from the 52nd floor in Roppongi.",
    details: { kind: "generic", location: "Tokyo City View · Roppongi" },
  },
  {
    photo: "enoden", day: 3, category: "travel", subtype: "train",
    title: "江之电一日券", titleEn: "Enoden One-Day Pass",
    note: "从藤泽到镰仓，沿着海岸线。", noteEn: "Along the coast from Fujisawa to Kamakura.",
    details: { kind: "train", operator: "Enoden", trainNumber: "", seatClass: "", coach: "", seat: "", departure: "Fujisawa", arrival: "Kamakura", departureTime: "" },
  },
  {
    photo: "kin-sushi", day: 3, category: "food",
    title: "横滨 · 回し寿司 活", titleEn: "Yokohama · Kaiten Sushi Katsu",
    note: "在横滨 Sky Building 吃的回转寿司。", noteEn: "Conveyor-belt sushi in Yokohama’s Sky Building.",
    details: { kind: "generic", location: "Sky Building · Yokohama", amount: "JPY 1,793" },
  },
  {
    photo: "second-street", day: 4, category: "shopping",
    title: "池袋 PARCO · 2nd STREET", titleEn: "2nd STREET · Ikebukuro PARCO",
    note: "在池袋淘到一件黑色夹克。", noteEn: "A secondhand black jacket from Ikebukuro.",
    details: { kind: "generic", location: "Ikebukuro PARCO · Tokyo", item: "Coach Jacket · L / Black", amount: "JPY 10,900" },
  },
  {
    photo: "kiddy-land", day: 5, category: "shopping",
    title: "原宿 KIDDY LAND · 吉伊卡哇", titleEn: "Chiikawa at KIDDY LAND Harajuku",
    note: "原宿买的吉伊卡哇。", noteEn: "Chiikawa finds from Harajuku.",
    details: { kind: "generic", location: "KIDDY LAND · Harajuku" },
  },
  {
    photo: "museum", day: 5, category: "exhibition",
    title: "国立西洋美术馆 · 印象派展", titleEn: "Impressionist Exhibition · National Museum of Western Art",
    note: "奥赛馆藏特展，票根上留了一枚红色日期章。", noteEn: "An exhibition of works from the Musée d’Orsay, with a red date stamp on the ticket.",
    details: { kind: "generic", location: "National Museum of Western Art · Ueno" },
  },
  {
    photo: "cx527", day: 6, category: "travel", subtype: "flight",
    title: "东京成田 → 香港国际", titleEn: "Tokyo Narita → Hong Kong",
    note: "从成田飞回香港。", noteEn: "The flight home from Narita to Hong Kong.",
    details: { kind: "flight", airline: "Cathay Pacific", airlineCode: "CX", flightNumber: "CX527", aircraft: "", cabin: "economy", seat: "62K", boarding: "13:50", gate: "75", departure: "NRT", arrival: "HKG", departureTime: "14:20", arrivalTime: "" },
  },
];

const seedTrip: TripBook = {
  id: "trip-tokyo",
  source: "sample",
  title: "东京 · 2026 冬",
  titleEn: "Tokyo · Winter 2026",
  startDate: "2026-01-19",
  endDate: "2026-01-24",
  route: "东京 · 镰仓 · 横滨",
  routeEn: "Tokyo · Kamakura · Yokohama",
  note: "六本木的展望台、江之电的粉色车票和几张舍不得丢的小票。",
  noteEn: "A view from Roppongi, a pink Enoden pass and a few receipts worth keeping.",
};

const tokyoCoverUrl = "/stub-assets/tokyo/enoden.png";
const tokyoRecords = tokyoTickets.map<StubRecord>(({ photo, day, ...ticket }) => {
  const occurredOn = `2026-01-${18 + day}`;
  const timestamp = `${occurredOn}T00:00:00.000Z`;
  return {
    ...ticket,
    id: `seed-tokyo-${photo}`,
    schemaVersion: 2,
    source: "sample",
    occurredOn,
    tags: [],
    primaryMediaId: `media-tokyo-${photo}`,
    attachmentIds: [],
    createdAt: timestamp,
    updatedAt: timestamp,
  };
});

seedMedia.push(...tokyoRecords.map<MediaAsset>((record, index) => ({
  id: record.primaryMediaId,
  role: "ticket",
  source: "bundled",
  url: tokyoTickets[index].photo === "enoden" ? tokyoCoverUrl : `/stub-assets/tokyo/${tokyoTickets[index].photo}.jpg`,
  createdAt: record.createdAt,
})));

const seedTripItems = tokyoRecords.map<TripItem>((record, index) => ({
  id: `trip-item-${record.id}`,
  tripId: seedTrip.id,
  stubId: record.id,
  order: index + 1,
  day: tokyoTickets[index].day,
  caption: "",
  rotation: 0,
  scale: 1,
}));

function requestResult<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"));
  });
}

function transactionDone(transaction: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error("IndexedDB transaction aborted"));
    transaction.onerror = () => reject(transaction.error ?? new Error("IndexedDB transaction failed"));
  });
}

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("records")) db.createObjectStore("records", { keyPath: "id" });
      if (!db.objectStoreNames.contains("media")) db.createObjectStore("media", { keyPath: "id" });
      if (!db.objectStoreNames.contains("trips")) db.createObjectStore("trips", { keyPath: "id" });
      if (!db.objectStoreNames.contains("tripItems")) db.createObjectStore("tripItems", { keyPath: "id" });
      if (!db.objectStoreNames.contains("settings")) db.createObjectStore("settings", { keyPath: "key" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Unable to open local library"));
  });
}

function dataUrlToBlob(dataUrl: string) {
  const [meta, encoded] = dataUrl.split(",");
  if (!encoded) throw new Error("Invalid legacy image");
  const mime = meta.match(/data:([^;]+)/)?.[1] ?? "image/jpeg";
  const bytes = window.atob(encoded);
  const array = new Uint8Array(bytes.length);
  for (let index = 0; index < bytes.length; index += 1) array[index] = bytes.charCodeAt(index);
  return new Blob([array], { type: mime });
}

function legacyCategory(type: LegacyStub["type"]): CategoryId {
  const mapping: Record<LegacyStub["type"], CategoryId> = {
    电影: "movie",
    旅行: "travel",
    展览: "exhibition",
    餐饮: "food",
    购物: "shopping",
    其他: "other",
  };
  return mapping[type];
}

function readLegacyRecords() {
  try {
    const raw = window.localStorage.getItem(LEGACY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LegacyStub[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) => item && typeof item.id === "string" && typeof item.title === "string" && typeof item.image === "string",
    );
  } catch {
    return [];
  }
}

async function migrateLegacy(db: IDBDatabase) {
  const markerTransaction = db.transaction("settings", "readonly");
  const markerDone = transactionDone(markerTransaction);
  const markerRequest = requestResult<{ key: string; value: boolean } | undefined>(
    markerTransaction.objectStore("settings").get(MIGRATION_KEY),
  );
  const [marker] = await Promise.all([markerRequest, markerDone]);
  if (marker?.value) return 0;

  const legacy = readLegacyRecords();
  const converted = legacy.map((entry) => {
    const mediaId = `media-${entry.id}-ticket`;
    const category = legacyCategory(entry.type);
    const timestamp = new Date().toISOString();
    const record: StubRecord = {
      schemaVersion: 2,
      id: entry.id,
      source: "user",
      title: entry.title,
      occurredOn: entry.date || getLocalDate(),
      category,
      subtype: category === "travel" ? "unknown" : undefined,
      note: entry.note ?? "",
      tags: [],
      primaryMediaId: mediaId,
      attachmentIds: [],
      details: { kind: "generic", location: "" },
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    const media: MediaAsset = {
      id: mediaId,
      role: "ticket",
      source: "upload",
      blob: dataUrlToBlob(entry.image),
      name: `${entry.title}.jpg`,
      createdAt: timestamp,
    };
    return { record, media };
  });

  if (converted.length) {
    const write = db.transaction(["records", "media"], "readwrite");
    const writeDone = transactionDone(write);
    converted.forEach(({ record, media }) => {
      write.objectStore("records").put(record);
      write.objectStore("media").put(media);
    });
    await writeDone;

    const verify = db.transaction(["records", "media"], "readonly");
    const verifyDone = transactionDone(verify);
    const verifiedRequests = Promise.all(
      converted.flatMap(({ record, media }) => [
        requestResult(verify.objectStore("records").get(record.id)),
        requestResult(verify.objectStore("media").get(media.id)),
      ]),
    );
    const [verified] = await Promise.all([verifiedRequests, verifyDone]);
    if (verified.some((item) => !item)) throw new Error("Legacy migration verification failed");
  }

  const finish = db.transaction("settings", "readwrite");
  const finishDone = transactionDone(finish);
  finish.objectStore("settings").put({ key: MIGRATION_KEY, value: true, count: converted.length });
  await finishDone;
  return converted.length;
}

async function getAllFromStore<T>(db: IDBDatabase, storeName: string) {
  const transaction = db.transaction(storeName, "readonly");
  const done = transactionDone(transaction);
  const valuesRequest = requestResult<T[]>(transaction.objectStore(storeName).getAll());
  const [values] = await Promise.all([valuesRequest, done]);
  return values;
}

async function loadLibrary(): Promise<LibraryState> {
  const db = await openDatabase();
  const migrated = await migrateLegacy(db);
  const [records, media, trips, tripItems] = await Promise.all([
    getAllFromStore<StubRecord>(db, "records"),
    getAllFromStore<MediaAsset>(db, "media"),
    getAllFromStore<TripBook>(db, "trips"),
    getAllFromStore<TripItem>(db, "tripItems"),
  ]);
  const settings = await getAllFromStore<{ key: string; value?: unknown }>(db, "settings");
  const savedTags = settings.find((setting) => setting.key === "custom-tags-v1")?.value;
  const customTags = Array.isArray(savedTags) ? savedTags.filter((tag): tag is string => typeof tag === "string" && tag.startsWith("custom:")) : [];
  const saved = settings.find(setting => setting.key === SAMPLE_TAG_KEY)?.value;
  const sampleTags: Record<string, string[]> = {};
  if (saved && typeof saved === "object") {
    for (const [id, tags] of Object.entries(saved)) {
      if (Array.isArray(tags)) sampleTags[id] = tags.filter(tag => typeof tag === "string");
    }
  }
  return { db, records, media, trips, tripItems, migrated, customTags, sampleTags };
}

async function saveRecordBundle(
  db: IDBDatabase,
  record: StubRecord,
  media: MediaAsset[],
  tripItem?: TripItem,
  removedMediaIds: string[] = [],
  removedTripItemIds: string[] = [],
  savedCustomTags?: string[],
) {
  const stores = tripItem || removedTripItemIds.length ? ["records", "media", "tripItems"] : ["records", "media"];
  if (savedCustomTags) stores.push("settings");
  const transaction = db.transaction(stores, "readwrite");
  const done = transactionDone(transaction);
  transaction.objectStore("records").put(record);
  if (savedCustomTags) transaction.objectStore("settings").put({ key: "custom-tags-v1", value: savedCustomTags });
  media.forEach((asset) => transaction.objectStore("media").put(asset));
  removedMediaIds.forEach((id) => transaction.objectStore("media").delete(id));
  if (tripItem) transaction.objectStore("tripItems").put(tripItem);
  removedTripItemIds.forEach((id) => transaction.objectStore("tripItems").delete(id));
  await done;
}

async function saveTripBook(db: IDBDatabase, trip: TripBook) {
  const transaction = db.transaction("trips", "readwrite");
  const done = transactionDone(transaction);
  transaction.objectStore("trips").put(trip);
  await done;
}

async function saveTripItem(db: IDBDatabase, item: TripItem) {
  const transaction = db.transaction("tripItems", "readwrite");
  const done = transactionDone(transaction);
  transaction.objectStore("tripItems").put(item);
  await done;
}

async function deleteRecordBundle(db: IDBDatabase, record: StubRecord) {
  const currentItems = await getAllFromStore<TripItem>(db, "tripItems");
  const transaction = db.transaction(["records", "media", "tripItems"], "readwrite");
  const done = transactionDone(transaction);
  transaction.objectStore("records").delete(record.id);
  [record.primaryMediaId, record.posterMediaId, ...record.attachmentIds].filter(Boolean).forEach((id) => {
    transaction.objectStore("media").delete(id as string);
  });
  currentItems.filter((item) => item.stubId === record.id).forEach((item) => {
    transaction.objectStore("tripItems").delete(item.id);
  });
  await done;
}

function readAndResizeImage(file: File, role: MediaRole) {
  return new Promise<PendingMedia>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("无法读取这张图片"));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("暂时无法识别这个图片格式"));
      image.onload = () => {
        if (role === "ticket") {
          const id = "media-" + crypto.randomUUID();
          resolve({ id, role, blob: file, preview: URL.createObjectURL(file), name: file.name, ownsPreview: true });
          return;
        }
        const maxEdge = 1600;
        const scale = Math.min(1, maxEdge / Math.max(image.width, image.height));
        const width = Math.max(1, Math.round(image.width * scale));
        const height = Math.max(1, Math.round(image.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d");
        if (!context) {
          reject(new Error("浏览器无法处理这张图片"));
          return;
        }
        context.fillStyle = "#fffdf8";
        context.fillRect(0, 0, width, height);
        context.drawImage(image, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error("图片压缩失败"));
              return;
            }
            const id = `media-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
            resolve({ id, role, blob, preview: URL.createObjectURL(blob), name: file.name, ownsPreview: true });
          },
          "image/jpeg",
          0.84,
        );
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function formatDate(date: string, locale: Locale) {
  const parsed = new Date(`${date}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : "en-US", {
    year: "numeric",
    month: locale === "zh" ? "2-digit" : "short",
    day: "2-digit",
  }).format(parsed);
}

function categoryLabel(category: CategoryId, locale: Locale) {
  const labels: Record<CategoryId, [string, string]> = {
    movie: ["电影票", "Movie ticket"],
    show: ["演出票", "Live performance"],
    flight: ["登机牌", "Boarding pass"],
    train: ["车票", "Train ticket"],
    travel: ["待确认交通票", "Unsorted transport"],
    exhibition: ["门票", "Admission ticket"],
    food: ["餐饮小票", "Dining receipt"],
    hotel: ["酒店房卡", "Hotel key"],
    shopping: ["购物小票", "Shopping receipt"],
    other: ["自定义票据", "Custom stub"],
  };
  return labels[category][locale === "zh" ? 0 : 1];
}

function movieFormatLabel(format: string) {
  return { imax: "IMAX", "dolby-cinema": "Dolby Cinema", cinity: "CINITY", "4dx": "4DX" }[format] ?? format;
}

function cabinLabel(cabin: string, locale: Locale) {
  const labels: Record<string, [string, string]> = {
    economy: ["经济舱", "Economy"],
    premium: ["超级经济舱", "Premium Economy"],
    business: ["商务舱", "Business"],
    first: ["头等舱", "First"],
  };
  return (labels[cabin] ?? [cabin, cabin])[locale === "zh" ? 0 : 1];
}

function trainClassLabel(value: string, locale: Locale) {
  const labels: Record<string, [string, string]> = {
    second: ["二等座", "Second class"],
    first: ["一等座", "First class"],
    business: ["商务座", "Business class"],
    sleeper: ["卧铺", "Sleeper"],
  };
  return (labels[value] ?? [value, value])[locale === "zh" ? 0 : 1];
}

function tagLabel(tag: string, locale: Locale) {
  if (tag.startsWith("format:")) return movieFormatLabel(tag.slice(7));
  const systemTag = suggestedTags.find((item) => item.id === tag);
  if (systemTag) return locale === "zh" ? systemTag.zh : systemTag.en;
  return tag.startsWith("custom:") ? tag.slice("custom:".length) : tag;
}

function normalizeRecord(record: StubRecord): StubRecord {
  const category = record.category === "travel"
    ? record.subtype === "flight" || record.details.kind === "flight" ? "flight"
      : record.subtype === "train" || record.details.kind === "train" ? "train" : "travel"
    : record.category;
  const formats = record.details.kind === "movie" ? record.details.formatIds.map((id) => `format:${id}`) : [];
  return { ...record, category, subtype: category === "flight" || category === "train" ? category : record.subtype, tags: [...new Set([...record.tags, ...formats])] };
}

function normalizedTagName(value: string) {
  return value.normalize("NFKC").trim().replace(/^#+/, "").trim().replace(/\s+/g, " ");
}

function recordTitle(record: StubRecord, locale: Locale) {
  return locale === "en" && record.titleEn ? record.titleEn : record.title;
}

function recordNote(record: StubRecord, locale: Locale) {
  return locale === "en" && record.noteEn ? record.noteEn : record.note;
}

function tripTitle(trip: TripBook, locale: Locale) {
  return locale === "en" && trip.titleEn ? trip.titleEn : trip.title;
}

/* ---------- 回顾：统计与分组（纯函数，基于真实记录计算） ---------- */

type ReviewPeriod = "day" | "week" | "month";

function toDayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function parseLocalDay(dateStr: string): Date {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1);
}

function startOfWeek(date: Date): Date {
  const result = new Date(date);
  const offset = (result.getDay() + 6) % 7; // 周一作为一周起点
  result.setDate(result.getDate() - offset);
  result.setHours(0, 0, 0, 0);
  return result;
}

function periodKeyFor(dateStr: string, period: ReviewPeriod): string {
  if (period === "day") return dateStr;
  const date = parseLocalDay(dateStr);
  if (period === "week") return toDayKey(startOfWeek(date));
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

type ReviewGroup = { key: string; label: string; records: StubRecord[] };

function reviewGroupLabel(key: string, period: ReviewPeriod, locale: Locale, todayKey: string): string {
  const zh = locale === "zh";
  if (period === "day") {
    if (key === todayKey) return zh ? "今天" : "Today";
    const yesterday = new Date();
    yesterday.setHours(0, 0, 0, 0);
    yesterday.setDate(yesterday.getDate() - 1);
    if (key === toDayKey(yesterday)) return zh ? "昨天" : "Yesterday";
    return formatDate(key, locale);
  }
  if (period === "week") {
    if (key === toDayKey(startOfWeek(new Date()))) return zh ? "本周" : "This week";
    const lastWeek = new Date();
    lastWeek.setDate(lastWeek.getDate() - 7);
    if (key === toDayKey(startOfWeek(lastWeek))) return zh ? "上周" : "Last week";
    const start = parseLocalDay(key);
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    const fmt = (d: Date) => (zh ? `${d.getMonth() + 1}月${d.getDate()}日` : `${d.getMonth() + 1}/${d.getDate()}`);
    return `${fmt(start)} – ${fmt(end)}`;
  }
  const [year, month] = key.split("-").map(Number);
  return zh
    ? `${year}年${month}月`
    : new Intl.DateTimeFormat("en-US", { year: "numeric", month: "long" }).format(new Date(year ?? 1970, (month ?? 1) - 1, 1));
}

function buildReviewGroups(records: StubRecord[], period: ReviewPeriod, locale: Locale): ReviewGroup[] {
  const todayKey = toDayKey(new Date());
  const map = new Map<string, StubRecord[]>();
  for (const record of records) {
    const key = periodKeyFor(record.occurredOn, period);
    const bucket = map.get(key);
    if (bucket) bucket.push(record);
    else map.set(key, [record]);
  }
  return [...map.entries()]
    .map(([key, groupRecords]) => ({
      key,
      label: reviewGroupLabel(key, period, locale, todayKey),
      records: groupRecords.sort((a, b) => (a.occurredOn < b.occurredOn ? 1 : -1)),
    }))
    .sort((a, b) => (a.key < b.key ? 1 : -1));
}

function ScreenHeader({ title, onBack, action }: { title: string; onBack: () => void; action?: React.ReactNode }) {
  return (
    <header className="subpage-header">
      <button className="icon-button plain" type="button" onClick={onBack} aria-label={document.documentElement.lang.startsWith("zh") ? "返回" : "Back"}>
        <ChevronLeftIcon width={23} height={23} />
      </button>
      <h1>{title}</h1>
      <span className="header-action">{action}</span>
    </header>
  );
}

function FlightCard({ details, locale }: { details: FlightDetails; locale: Locale }) {
  const airlineMark = (details.airlineCode || details.airline || "—").slice(0, 2).toUpperCase();
  const airlineLogo = airlineLogoFor(carrierKey(details));
  return (
    <section className="flight-card" aria-label={locale === "zh" ? "航班卡片" : "Flight card"}>
      <div className="flight-card-top">
        {airlineLogo ? <img className="airline-logo" src={airlineLogo} alt={`${details.airline || airlineMark} logo`} draggable={false} /> : <span className="airline-mark" aria-label={`${details.airline} airline code`}>{airlineMark}</span>}
        <div>
          <p>{details.airline || (locale === "zh" ? "航空公司" : "Airline")}</p>
          <strong>{details.flightNumber || "—"}</strong>
        </div>
        <span className="flight-status">{locale === "zh" ? "行程存根" : "TRIP STUB"}</span>
      </div>
      <div className="flight-route">
        <div>
          <strong>{details.departure || "—"}</strong>
          <span>{details.departureTime || "—"}</span>
        </div>
        <div className="flight-line" aria-hidden="true">
          <PaperPlaneIcon width={20} height={20} />
        </div>
        <div>
          <strong>{details.arrival || "—"}</strong>
          <span>{details.arrivalTime || "—"}</span>
        </div>
      </div>
      <div className="flight-meta">
        <span><small>{locale === "zh" ? "机型" : "AIRCRAFT"}</small>{details.aircraft || "—"}</span>
        <span><small>{locale === "zh" ? "舱位" : "CABIN"}</small>{details.cabin ? cabinLabel(details.cabin, locale) : "—"}</span>
        <span><small>{locale === "zh" ? "座位" : "SEAT"}</small>{details.seat || "—"}</span>
      </div>
    </section>
  );
}

function useCategoryTags(records: StubRecord[], category: CategoryId | "all") {
  const tags = useMemo(() => [...new Set(records.flatMap((record) =>
    category === "all" || record.category === category ? record.tags : [],
  ))], [records, category]);
  const [selection, setSelection] = useState("all");
  const active = tags.includes(selection) ? selection : "all";
  // Invalidate stale selections after category changes, edits or deletions.
  useEffect(() => {
    if (selection !== active) setSelection(active);
  }, [selection, active]);
  return [active, setSelection, tags] as const;
}

const carrierNames: Record<string, [string,string]> = {
  CX:["国泰航空","Cathay Pacific"], JL:["日本航空","Japan Airlines"], AF:["法国航空","Air France"],
  QR:["卡塔尔航空","Qatar Airways"], CA:["中国国航","Air China"], MU:["东方航空","China Eastern"], CZ:["南方航空","China Southern"],
};
function carrierKey(f: FlightDetails) {
  const code = f.airlineCode?.trim().toUpperCase();
  const name = f.airline?.trim() || "";
  return code || Object.keys(carrierNames).find(k => carrierNames[k].some(n => n.toLowerCase() === name.toLowerCase()))
    || name || f.flightNumber?.trim().match(/^([a-z]{2})\s*\d/i)?.[1].toUpperCase() || "";
}

function useFlightFilters(records: StubRecord[], category: CategoryId | "all", locale: Locale) {
  const [carrier, setCarrier] = useState("");
  const [cabin, setCabin] = useState("");
  const flights = records.flatMap(r => r.details.kind === "flight" ? [r.details] : []);
  const carriers = [...new Set(flights.map(carrierKey).filter(Boolean))];
  const cabins = [...new Set(flights.map(f => f.cabin).filter(Boolean))];
  const active = category === "flight";
  const airline = active && carriers.includes(carrier) ? carrier : "";
  const seatClass = active && cabins.includes(cabin) ? cabin : "";
  useEffect(() => { setCarrier(airline); setCabin(seatClass); }, [airline, seatClass]);
  const match = (r: StubRecord) => !active || (r.details.kind === "flight"
    && (!airline || carrierKey(r.details) === airline) && (!seatClass || r.details.cabin === seatClass));
  const zh = locale === "zh";
  const group = (label:string, options:string[], selected:string, change:(value:string)=>void, display:(value:string)=>string) =>
    options.length > 0 && <fieldset className="type-field"><legend>{label}</legend><div className="type-options">
      {["", ...options].map(value => <button key={value} type="button" className={"type-chip"+(value===selected?" selected":"")}
        aria-pressed={value===selected} onClick={()=>change(value===selected?"":value)}>{value ? display(value) : zh?"全部":"All"}</button>)}
    </div></fieldset>;
  const filters = active && <div className="flight-facets">
    {group(zh?"航司":"Airline", carriers, airline, setCarrier, k=>carrierNames[k]?.[zh?0:1] || flights.find(f=>carrierKey(f)===k)?.airline || k)}
    {group(zh?"舱位":"Cabin", cabins, seatClass, setCabin, k=>cabinLabel(k,locale))}
  </div>;
  return { match, filters };
}

const cinemas: Record<string,string> = {
  "CGV 影城": "#a33726",
  "万象影城": "#343f55",
  "万达影城": "#812136",
  "K11": "#164d45",
  "百老汇影城": "#773951",
  "金逸影城": "#78521b",
  "中影国际影城": "#233f6b",
  "卢米埃影城": "#523460",
  "博纳国际影城": "#315265",
  "橙天嘉禾": "#a54512",
  "星美国际影城": "#5e416e",
  "大地影院": "#396047",
  "横店电影城": "#534332",
  "保利国际影城": "#762b20",
  "英皇戏院": "#584024",
  "耀莱成龙国际影城": "#393840",
  "寰映影城": "#215461",
  "幸福蓝海国际影城": "#23578b",
  "SFC 上影影城": "#74294b"
};
const hotels: Record<string, { group:string; tier:string; mark:string; color:string; logo:(string|number)[]|null }> = hotelCatalog;
const hotelNames = Object.keys(hotels);
const cinemaChain = (value:string) => Object.keys(cinemas).find(name =>
  value.toLowerCase().includes(name.replace(/(国际影城|影城|戏院|影院|电影城)$/, "").trim().toLowerCase())
) || (/wanda/i.test(value) ? "万达影城" : "");

function ChainPicker({value, change, locale}: {value:string; change:(name:string)=>void; locale:Locale}) {
  return <label className="print-choice">{locale==="zh"?"院线":"Cinema chain"}
    <select value={cinemaChain(value)} onChange={e=>change(e.target.value)}>
      <option value="">{locale==="zh"?"其他 / 自填":"Other / custom"}</option>
      {Object.keys(cinemas).map(name=><option key={name}>{name}</option>)}
    </select></label>;
}

function HotelPicker({value, change, locale}: {value:string; change:(name:string)=>void; locale:Locale}) {
  const group=hotels[value]?.group || "其他品牌";
  const names=hotelNames.filter(n=>hotels[n].group===group);
  return <div className="key-options">
    <label className="print-choice">{locale==="zh"?"酒店集团":"Group"}
      <select value={group} onChange={e=>change(hotelNames.find(n=>hotels[n].group===e.target.value)!)}>
        {[...new Set(hotelNames.map(n=>hotels[n].group))].map(n=><option key={n}>{n}</option>)}
      </select></label>
    <label className="print-choice">{locale==="zh"?"品牌":"Brand"}
      <select value={value} onChange={e=>change(e.target.value)}>
        {[...new Set(names.map(n=>hotels[n].tier))].map(t=><optgroup key={t} label={t}>
          {names.filter(n=>hotels[n].tier===t).map(n=><option key={n} value={n}>{locale==="zh"?n:hotels[n].mark}</option>)}
        </optgroup>)}
      </select></label>
  </div>;
}

function RoomKey({name}:{name:string}) {
  const {mark,color,logo}=hotels[name] || hotels["其他酒店"];
  const [file,w,h,x,y]=logo || [];
  return <span className="key" data-brand={name} style={{backgroundColor:"#"+color,color:"white"}}>
    <span className="key-ornament" aria-hidden="true"/>
    <span className="key-signature">{logo?<img alt={name} draggable={false} className={/^(m\d|moxy|rz|hy)/.test(String(file))?"paper-logo":"clear-logo"}
      src={"/stub-assets/hotel/"+file} style={{"--ink-width":Math.min(45/+w,23/+h)+"cqi",transform:"translate("+(-100*Number(x))+"%,"+(-100*Number(y))+"%)"} as React.CSSProperties}/>:mark}</span>
  </span>;
}

function AirPrint({flight:f,date,zh,title}:{flight:FlightDetails;date:string;zh:boolean;title:string}) {
  const code = carrierKey(f);
  const logo = airlineLogoFor(code);
  const cities = title.split(/\s*→\s*/);
  const endpoint = (port:string, time:string, index:number) => (
    <span className="air-port">
      <b className={port.length>4?"long-port":""}>{port || "—"}</b>
      <span>{cities.length===2 && cities[index] !== port && cities[index]} {time && <time>{time}</time>}</span>
    </span>
  );
  return <span className="air-print" data-airline={code}>
    <span className="sky-band">
      {logo && ["QR","AF","CX"].includes(code) ?
        <span className="air-wordmark"><img src={logo} alt={f.airline || code} draggable={false}/></span> :
        <span>{logo && <img src={logo} alt="" draggable={false}/>}{f.airline||code||"BOARDING PASS"}</span>}
      <b>{f.flightNumber || code}</b>
    </span>
    <span className="air-route">{endpoint(f.departure,f.departureTime,0)}
      <span className="air-path"><img src="/stub-assets/flight-route.svg" draggable={false} alt=""/>
        {f.cabin && <small>{cabinLabel(f.cabin,zh?"zh":"en")}</small>}
      </span>
      {endpoint(f.arrival,f.arrivalTime,1)}
    </span>
    <span className="air-foot"><span><small>{zh?"日期":"DATE"}</small>{date||"—"}</span>
      {f.boarding && <span><small>{zh?"登机":"BOARD"}</small>{f.boarding}</span>}
      {f.gate && <span><small>{zh?"登机口":"GATE"}</small>{f.gate}</span>}
      {f.seat && <span><small>{zh?"座位":"SEAT"}</small>{f.seat}</span>}<i className="ink-code" aria-hidden="true"/></span>
  </span>;
}

function PrintSampler({locale}:{locale:Locale}) {
  const zh=locale==="zh";
  const [kind,setKind]=useState<CategoryId>("movie");
  const [chain,setChain]=useState("CGV 影城");
  const [brand,setBrand]=useState("万豪");
  const ticket=tokyoRecords.find(r=>r.id==="seed-tokyo-"+(kind==="flight"?"cx520":"second-street"))!;
  const sample = scannedSamples.find(r => r.details.kind === "movie" && cinemaChain(r.details.cinema) === chain);
  const preview:PassData=kind==="hotel"?{category:kind,title:"",tags:[],occurredOn:"",details:{kind:"generic",location:"",hotelBrand:brand}}:
    kind==="movie" ? sample ?? {category:kind,title:zh?"影片名称":"Film title",tags:[],occurredOn:"",details:{kind:"movie",cinema:chain,filmTitle:"",hall:"",seat:"",formatIds:[]}} : normalizeRecord(ticket);
  return <details className="print-sampler">
    <summary>{zh?"票面图鉴":"Ticket designs"}</summary>
    <div className="print-layout"><div>
      <div className="type-options">{(["movie","flight","shopping","hotel"] as const).map(k=><button type="button" key={k} className={"type-chip"+(kind===k?" selected":"")} aria-pressed={kind===k} onClick={()=>setKind(k)}>{categoryLabel(k,locale)}</button>)}</div>
      {kind==="movie" && <ChainPicker value={chain} change={setChain} locale={locale}/>}
      {kind==="hotel" && <HotelPicker value={brand} change={setBrand} locale={locale}/>}
      {kind==="movie" && sample && <details key={sample.id} className="print-reference"><summary>{zh?"扫描件":"Scan"}</summary><img src={seedMedia.find(asset=>asset.id===sample.primaryMediaId)?.url} alt={recordTitle(sample,locale)} draggable={false}/></details>}
    </div><DigitalPass record={preview} locale={locale}/></div>
  </details>;
}

type PassData = Pick<StubRecord, "category" | "occurredOn" | "details" | "tags" | "title" | "titleEn">;

function DigitalPass({ record, locale, full = false }: { record: PassData; locale: Locale; full?: boolean }) {
  const zh = locale === "zh";
  const d = record.details;
  const cinema = d.kind === "movie" ? d.cinema?.normalize("NFKC") ?? "" : "";
  const edition = /万达|wanda/i.test(cinema) ? "marquee" : /k\s*11(?!\d)/i.test(cinema) ? "gallery" : record.category;
  const title = (d.kind === "movie" && d.filmTitle?.trim()) || (locale === "en" && record.titleEn) || record.title || (zh ? "待填写标题" : "Untitled");
  const fields: [string, string][] = [];
  const add = (label: string, value?: string) => {
    if (value?.trim()) fields.push([label, value.trim()]);
  };
  if (d.kind === "movie") {
    add(zh ? "影院" : "Cinema", d.cinema);
    add(zh ? "影厅" : "Hall", d.hall);
    add(zh ? "座位" : "Seat", d.seat);
  } else if (d.kind === "train" || d.kind === "flight") {
    if (d.kind === "flight") {
      add(zh ? "航班" : "Flight", [d.airline || d.airlineCode, d.flightNumber].filter(Boolean).join(" · "));
    } else {
      add(zh ? "运营方" : "Operator", d.operator);
      add(zh ? "车次" : "Train", d.trainNumber);
    }
    add(zh ? "出发" : "From", [d.departure, d.departureTime].filter(Boolean).join(" "));
    add(zh ? "抵达" : "To", [d.arrival, d.kind === "flight" && d.arrivalTime].filter(Boolean).join(" "));
    if (d.kind === "train") {
      add(zh ? "车厢" : "Coach", d.coach);
      if (d.seatClass) add(zh ? "席别" : "Class", trainClassLabel(d.seatClass, locale));
    }
    add(zh ? "座位" : "Seat", d.seat);
  } else {
    add(zh ? "地点" : "Place", d.location);
  }
  const tags = full ? record.tags : record.tags.slice(0, 3);
  const dining = record.category === "food";
  const special = dining || record.category==="hotel" || record.category==="shopping" || record.category==="movie" || record.category==="flight";
  if(special){
    const movie=d.kind==="movie"?d:null;
    const generic=d.kind==="generic"?d:null;
    const date=record.occurredOn.replaceAll("-",".");
    const key=generic?.hotelBrand || "其他酒店";
    const isKey=record.category==="hotel";
    const isAir=record.category==="flight" && d.kind==="flight";
    return <span className="digital-pass print-shell" data-edition={edition}>
      {isKey ? (record.title ? <span className="stay-wallet">
        <span className="stay-slip">
          <span><small>{zh ? hotels[key]?.group || "酒店" : "HOTEL"}</small><strong>{title}</strong></span>
          <span><small>{zh?"入住":"CHECK-IN"}</small><time>{date}</time></span>
        </span>
        <RoomKey name={key}/>
      </span> : <RoomKey name={key}/>) : isAir ? <AirPrint flight={d} date={date} zh={zh} title={title}/> :
        record.category==="movie" ? <span className="film-print" style={{"--chain":cinemas[cinemaChain(cinema)]||"#42394d"} as React.CSSProperties}>
          <span className="film-stock"><span>{cinema || (zh?"电影票":"Cinema")}</span><strong>{title}</strong>
            <span><span>{date || "—"}　{movie?.showtime}</span><span>{movie?.formatIds.map(movieFormatLabel).join(" · ")}</span></span></span>
          <span className="film-tear"><small>{zh?"影厅":"HALL"}</small><b className={(movie?.hall?.length ?? 0)>3?"long-value":""}>{movie?.hall||"—"}</b><small>{zh?"座位":"SEAT"}</small><b className={(movie?.seat?.length ?? 0)>3?"long-value":""}>{movie?.seat||"—"}</b><i className="ink-code" aria-hidden="true"/></span>
        </span> :
        <span className="shop-print">
          <small>{dining ? (zh?"餐饮小票":"DINING RECEIPT") : (zh?"购物小票":"PURCHASE RECEIPT")}</small><strong>{title}</strong>
          <span>{generic?.location}</span>
          <span className="receipt-line">{date}{generic?.amount && <b>{generic.amount}</b>}</span>
          {generic?.item && <span>{generic.item}</span>}{!dining && <i className="ink-code" aria-hidden="true"/>}
        </span>}
      {isAir && !title.includes("→") && record.title && <span className="print-caption"><strong>{title}</strong></span>}
      {isKey && generic?.location && !title.includes(generic.location) && <span className="print-caption">{generic.location}</span>}
      {tags.length>0 && <span className="pass-tags">{tags.map(tag=><span key={tag}>{tagLabel(tag,locale)}</span>)}{tags.length<record.tags.length && <span>+{record.tags.length-tags.length}</span>}</span>}
    </span>;
  }

  return (
    <span className="digital-pass" data-edition={edition} data-enoden={d.kind === "train" && d.operator === "Enoden" || undefined}>
      <span className="pass-band">
        <span>{categoryLabel(record.category, locale)}</span>
      </span>
      <span className="pass-body">
        <strong>{title}</strong>
        {fields.length > 0 && <span className="pass-fields">{fields.map(([label, value]) =>
          <span key={label}><small>{label}</small>{value}</span>)}</span>}
        {tags.length > 0 && <span className="pass-tags">
          {tags.map(tag => <span key={tag}>{tagLabel(tag, locale)}</span>)}
          {tags.length < record.tags.length && <span>+{record.tags.length - tags.length}</span>}
        </span>}
      </span>
      <span className="pass-edge"><time dateTime={record.occurredOn}>{formatDate(record.occurredOn, locale) || (zh ? "日期未填" : "Undated")}</time><i aria-hidden="true" /></span>
    </span>
  );
}

function OriginalPhoto({ src, locale }: { src?: string; locale: Locale }) {
  const keyboard = useKeyboard();
  const viewer = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState("");
  const [large, setLarge] = useState(false);
  const [zoom, setZoom] = useState(false);
  const zh = locale === "zh";
  const label = src === tokyoCoverUrl ? (zh ? "江之电一日券" : "Enoden One-Day Pass")
    : src?.startsWith("/stub-assets/scans/") ? (zh ? "票据扫描件" : "Ticket scan")
    : (zh ? "票据原图" : "Original ticket");
  return <section className="original-photo">
    <h3>{label}</h3>
    {src && failed !== src ? <button type="button" aria-haspopup="dialog" aria-expanded={large} onClick={() => {
      keyboard.hide();
      viewer.current?.showModal();
      setLarge(true);
    }}>
      <img src={src} alt={label} draggable={false} onError={() => setFailed(src)} />
      {large ? (zh ? "收起" : "Collapse") : (zh ? "查看大图" : "Enlarge")}
    </button> : <p role="status">{locale === "zh" ? "原图暂不可用，存根信息仍可查看。" : "Original unavailable. Your details are still here."}</p>}
    <dialog className="scan-viewer" ref={viewer} aria-label={label} onClose={() => {setLarge(false); setZoom(false);}}>
      <header>
        <button type="button" aria-pressed={zoom} onClick={() => setZoom(!zoom)}>{zoom ? (zh?"适合宽度":"Fit width") : (zh?"放大细节":"Zoom in")}</button>
        <button type="button" onClick={() => viewer.current?.close()}>{zh?"关闭":"Close"} <Cross2Icon/></button>
      </header>
      {large && <div className="scan-scroll"><img data-zoom={zoom} src={src} alt={label} draggable={false}/></div>}
    </dialog>
  </section>;
}

function ArchivePassport({ records, locale, sample }: { records: StubRecord[]; locale: Locale; sample: boolean }) {
  const zh = locale === "zh";
  const dates = [...new Set(records.map(r => r.occurredOn).filter(Boolean))].sort();
  const totals = [
    [zh ? "存根" : "Stubs", records.length],
    [zh ? "天数" : "Days", dates.length],
    [zh ? "分类" : "Categories", new Set(records.map(r => r.category)).size],
    [zh ? "标签" : "Tags", new Set(records.flatMap(r => r.tags)).size],
  ] as const;
  return <section className="archive-passport">
    <small>STUB　/　{sample ? "SAMPLE" : "PERSONAL"}</small>
    <h2>{sample ? (zh ? "示例护照" : "Sample passport") : (zh ? "生活护照" : "Life passport")}</h2>
    <p>{dates.length ? [dates[0], ...(dates.length > 1 ? [dates[dates.length - 1]] : [])].join("  —  ") : (zh ? "尚无日期" : "No dates")}</p>
    <dl>{totals.map(([name, count]) => <div key={name}><dt>{name}</dt><dd>{count}</dd></div>)}</dl>
  </section>;
}

// /ios embeds this same app on the same origin, including its IndexedDB.
const iosPresentation = typeof window !== "undefined"
  && new URLSearchParams(window.location.search).get("presentation") === "ios";

function BottomNav({
  active,
  locale,
  onNavigate,
  onAdd,
}: {
  active: MainTab;
  locale: Locale;
  onNavigate: (tab: MainTab) => void;
  onAdd: () => void;
}) {
  const items: Array<{ id: MainTab; zh: string; en: string; icon: React.ReactNode }> = [
    { id: "home", zh: "存根", en: "Stubs", icon: <HomeIcon /> },
    { id: "trips", zh: "旅册", en: "Trips", icon: <ReaderIcon /> },
    { id: "wall", zh: "墙", en: "Wall", icon: <DashboardIcon /> },
    { id: "profile", zh: "回顾", en: "Review", icon: <PersonIcon /> },
  ];
  return (
    <nav className="bottom-nav" aria-label={locale === "zh" ? "主导航" : "Main navigation"}>
      <span className="nav-rail-brand" aria-hidden="true">Stub<small>{locale === "zh" ? "生活存根" : "LIFE ARCHIVE"}</small></span>
      {items.slice(0, 2).map((item) => (
        <button key={item.id} type="button" aria-current={active === item.id ? "page" : undefined} className={active === item.id ? "nav-item active" : "nav-item"} onClick={() => onNavigate(item.id)}>
          {item.icon}<span>{locale === "zh" ? item.zh : item.en}</span>
        </button>
      ))}
      <button className="nav-add" type="button" onClick={onAdd} aria-label={locale === "zh" ? "留下一张" : "Add a stub"}>
        <PlusIcon width={25} height={25} /><span className="nav-add-label">{locale === "zh" ? "留下一张" : "Add a stub"}</span>
      </button>
      {items.slice(2).map((item) => (
        <button key={item.id} type="button" aria-current={active === item.id ? "page" : undefined} className={active === item.id ? "nav-item active" : "nav-item"} onClick={() => onNavigate(item.id)}>
          {item.icon}<span>{locale === "zh" ? item.zh : item.en}</span>
        </button>
      ))}
      {!iosPresentation && (
        <a className="ios-demo-entry" href="/ios" data-testid="ios-demo-entry">
          <MobileIcon width={19} height={19} aria-hidden="true" />
          <span>{locale === "zh" ? "手机版体验" : "iOS demo"}</span>
        </a>
      )}
    </nav>
  );
}

export default function Prototype() {
  const keyboard = useKeyboard();
  const cameraInput = useRef<HTMLInputElement | null>(null);
  const libraryInput = useRef<HTMLInputElement | null>(null);
  const attachmentInput = useRef<HTMLInputElement | null>(null);
  const posterInput = useRef<HTMLInputElement | null>(null);
  const [page, setPage] = useState<Page>("home");
  const [activeTab, setActiveTab] = useState<MainTab>("home");
  const [fromBook, setFromBook] = useState(false);
  const [returnTab, setReturnTab] = useState<MainTab>("home");
  const [db, setDb] = useState<IDBDatabase | null>(null);
  const [userRecords, setUserRecords] = useState<StubRecord[]>([]);
  const [userMedia, setUserMedia] = useState<MediaAsset[]>([]);
  const [userTrips, setUserTrips] = useState<TripBook[]>([]);
  const [userTripItems, setUserTripItems] = useState<TripItem[]>([]);
  const [mediaUrls, setMediaUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [storageError, setStorageError] = useState(false);
  const [draft, setDraft] = useState<DraftStub>(makeEmptyDraft);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const ticketOrigin = useRef<DOMRect | null>(null);
  const detailRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const start = ticketOrigin.current;
    ticketOrigin.current = null;
    const main = detailRef.current;
    const ticket = main?.querySelector<HTMLElement>(".film-print");
    if (!start?.width || !main || !ticket?.animate) return;

    // Measure without the default screen and paper entrance transforms.
    main.classList.add("ticket-arrival");
    const end = ticket.getBoundingClientRect();
    if (!end.width || !end.height) return;
    const x = start.left - end.left;
    const y = start.top - end.top;
    const motion = ticket.animate([
      { transform: `translate3d(${x}px,${y}px,0) scale(${start.width / end.width},${start.height / end.height})` },
      { transform: "none" },
    ], {
      duration: Math.min(320, 235 + Math.hypot(x, y) * 0.16),
      easing: "cubic-bezier(.22,.68,.28,1)",
    });
    return () => motion.cancel();
  }, [page, selectedId]);
  const [selectedTripId, setSelectedTripId] = useState(seedTrip.id);
  const [filterOpen, setFilterOpen] = useState(false);
  const [filter, setFilter] = useState<CategoryId | "all">("all");
  const [wallFilter, setWallFilter] = useState<CategoryId | "all">("all");

  const [tripMode, setTripMode] = useState<"map" | "books">("map");
  const [tripPickerOpen, setTripPickerOpen] = useState(false);
  const [tripCreateOpen, setTripCreateOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [reviewPeriod, setReviewPeriod] = useState<ReviewPeriod>("month");
  const [sampleTags, setSampleTags] = useState<LibraryState["sampleTags"]>({});
  const [detailTags, setDetailTags] = useState<string[] | null>(null);
  const [customTags, setCustomTags] = useState<string[]>([]);
  const [tagManagerOpen, setTagManagerOpen] = useState(false);
  const [tagName, setTagName] = useState("");
  const [editingTag, setEditingTag] = useState<string | null>(null);
  const [deletingTag, setDeletingTag] = useState<string | null>(null);
  const [tagError, setTagError] = useState("");
  const [tagBusy, setTagBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [reviewSource, setReviewSource] = useState<"auto" | "user" | "sample">("auto");
  const [reviewMonth, setReviewMonth] = useState("all");
  const [reviewCategory, setReviewCategory] = useState<CategoryId | "all">("all");

  const [memoryIndex, setMemoryIndex] = useState(0);
  const [newTrip, setNewTrip] = useState({ title: "", startDate: getLocalDate(), endDate: getLocalDate(), route: "", note: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [locale, setLocale] = useState<Locale>(() => (window.localStorage.getItem(LOCALE_KEY) === "en" ? "en" : "zh"));
  const [theme, setTheme] = useState<ThemeSetting>(() => {
    const stored = window.localStorage.getItem(THEME_KEY);
    // Older builds wrote "system" even when the user never chose a theme.
    return stored === "auto" ? "system" : stored === "dark" ? "dark" : "light";
  });
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false);

  const allRecords = useMemo(() => {
    const records = new Map([...scannedSamples, ...templateSamples, ...tokyoRecords].map((record) => [record.id, record]));
    for (const [id, tags] of Object.entries(sampleTags)) {
      const sample = records.get(id);
      if (sample) records.set(id, {...sample, tags});
    }
    userRecords.forEach((record) => records.set(record.id, record));
    return [...records.values()].map(normalizeRecord).sort((a, b) => b.occurredOn.localeCompare(a.occurredOn));
  }, [userRecords, sampleTags]);
  const allTripItems = useMemo(() => {
    const recordIds = new Set(allRecords.map((record) => record.id));
    const items = new Map(seedTripItems.map((item) => [item.id, item]));
    userTripItems.forEach((item) => {
      if (recordIds.has(item.stubId)) items.set(item.id, item);
    });
    return [...items.values()];
  }, [allRecords, userTripItems]);
  const hasLegacyTrip = allTripItems.some((item) => item.tripId === legacySeedTrip.id);
  const allTrips = useMemo(() => [
    seedTrip,
    ...(hasLegacyTrip ? [legacySeedTrip] : []),
    ...userTrips.filter((trip) => trip.id !== seedTrip.id && trip.id !== legacySeedTrip.id),
  ], [userTrips, hasLegacyTrip]);
  const [tagFilter, setTagFilter, homeTags] = useCategoryTags(allRecords, filter);
  const [wallTagFilter, setWallTagFilter, wallTags] = useCategoryTags(allRecords, wallFilter);
  const availableTags = useMemo(() => [...new Set(allRecords.flatMap((record) => record.tags))], [allRecords]);
  const tagLibrary = useMemo(() => [...new Set([...suggestedTags.map((tag) => tag.id), ...movieFormats.map((id) => `format:${id}`), ...customTags, ...availableTags])], [customTags, availableTags]);
  const homeFlights = useFlightFilters(allRecords, filter, locale);
  const wallFlights = useFlightFilters(allRecords, wallFilter, locale);
  const matchesSearch = (record: StubRecord) => [
    ...(record.details.kind === "flight" ? [cabinLabel(record.details.cabin,locale), ...(carrierNames[carrierKey(record.details)] || [])] : []),
    record.title, record.titleEn, record.note, record.noteEn, record.occurredOn,
    categoryLabel(record.category, "zh"), categoryLabel(record.category, "en"), ...(screeningAliases[record.id] ?? []),
    record.id.startsWith("sample-flight-") && record.details.kind === "flight" ? airlineSearchNames[record.details.airlineCode] : "",
    ...record.tags.flatMap((tag) => [tagLabel(tag, "zh"), tagLabel(tag, "en")]),
    ...Object.values(record.details).filter((value) => typeof value === "string"),
  ].join(" ").normalize("NFKC").toLocaleLowerCase().includes(search.trim().normalize("NFKC").toLocaleLowerCase());
  const visibleRecords = allRecords.filter(record => (filter === "all" || record.category === filter)
    && homeFlights.match(record) && (tagFilter === "all" || record.tags.includes(tagFilter)) && matchesSearch(record));
  const wallRecords = allRecords.filter(record => (wallFilter === "all" || record.category === wallFilter)
    && wallFlights.match(record) && (wallTagFilter === "all" || record.tags.includes(wallTagFilter)));
  const wallSamples = wallRecords.filter((record) => record.source === "sample").length;
  const selectedRecord = allRecords.find((record) => record.id === selectedId) ?? null;
  const [stop, setStop] = useState("");
  const [expanded, setExpanded] = useState(false);
  const selectedTrip = allTrips.find((trip) => trip.id === selectedTripId) ?? seedTrip;
  const selectedTripRecords = useMemo(
    () => allTripItems
      .filter((item) => item.tripId === selectedTrip.id)
      .sort((a, b) => a.order - b.order)
      .map((item) => ({ item, record: allRecords.find((record) => record.id === item.stubId) }))
      .filter((value): value is { item: TripItem; record: StubRecord } => Boolean(value.record)),
    [allTripItems, allRecords, selectedTrip.id],
  );
  const resolvedReviewSource = reviewSource === "auto" ? (userRecords.length ? "user" : "sample") : reviewSource;
  const reviewRecords = useMemo(() => allRecords.filter((record) => record.source === resolvedReviewSource), [allRecords, resolvedReviewSource]);
  const sampleRecordCount = allRecords.filter((record) => record.source === "sample").length;
  const reviewMonths = [...new Set(reviewRecords.map((record) => record.occurredOn.slice(0, 7)))].sort().reverse();
  const periodRecords = useMemo(() => reviewRecords.filter((record) => reviewMonth === "all" || record.occurredOn.startsWith(reviewMonth)), [reviewRecords, reviewMonth]);
  const [reviewTag, setReviewTag, reviewTags] = useCategoryTags(periodRecords, reviewCategory);
  const reviewFlights = useFlightFilters(periodRecords, reviewCategory, locale);
  const filteredReview = periodRecords.filter((record) => reviewFlights.match(record) && (reviewCategory === "all" || record.category === reviewCategory) && (reviewTag === "all" || record.tags.includes(reviewTag)));
  const reviewGroups = buildReviewGroups(filteredReview, reviewPeriod, locale);
  const memoryRecord = filteredReview.length ? filteredReview[memoryIndex % filteredReview.length] : null;
  const resolvedTheme = theme === "system" ? (systemDark ? "dark" : "light") : theme;
  const txt = (zh: string, en: string) => (locale === "zh" ? zh : en);
  // Curated stops belong only to the bundled Tokyo trip. Never infer user locations.
  const stops = [
    { key: "tokyo", name: txt("东京", "Tokyo"), ids: ["city-view", "second-street", "kiddy-land", "museum"] },
    { key: "kamakura", name: txt("镰仓", "Kamakura"), ids: ["enoden"] },
    { key: "yokohama", name: txt("横滨", "Yokohama"), ids: ["kin-sushi"] },
  ];
  const currentStop = selectedTrip.id === seedTrip.id && stops.find(entry => entry.key === stop);
  const chapter = currentStop ? selectedTripRecords.filter(({ record }) =>
    currentStop.ids.some(id => record.id === "seed-tokyo-" + id)) : selectedTripRecords;
  const posterCandidate = posterCandidateFor(draft.title);

  useEffect(() => {
    let cancelled = false;
    void loadLibrary()
      .then((library) => {
        if (cancelled) {
          library.db.close();
          return;
        }
        setDb(library.db);
        setUserRecords(library.records);
        setCustomTags(library.customTags);
        setSampleTags(library.sampleTags);
        setUserMedia(library.media);
        setUserTrips(library.trips);
        setUserTripItems(library.tripItems);
        if (library.migrated > 0) setToast(txt(`已安全迁移 ${library.migrated} 张旧存根`, `${library.migrated} saved stubs migrated safely`));
      })
      .catch(() => setStorageError(true))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // Database initialization runs once so it cannot overwrite migrated media.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const urls: Record<string, string> = {};
    const created: string[] = [];
    seedMedia.forEach((asset) => {
      if (asset.url) urls[asset.id] = asset.url;
    });
    userMedia.forEach((asset) => {
      if (asset.url) urls[asset.id] = asset.url;
      if (asset.blob) {
        const objectUrl = URL.createObjectURL(asset.blob);
        urls[asset.id] = objectUrl;
        created.push(objectUrl);
      }
    });
    setMediaUrls(urls);
    return () => created.forEach((url) => URL.revokeObjectURL(url));
  }, [userMedia]);

  useEffect(() => {
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    query.addEventListener?.("change", onChange);
    return () => query.removeEventListener?.("change", onChange);
  }, []);

  useEffect(() => {
    window.localStorage.setItem(THEME_KEY, theme === "system" ? "auto" : theme);
  }, [theme]);

  useEffect(() => {
    window.localStorage.setItem(LOCALE_KEY, locale);
    document.documentElement.lang = locale === "zh" ? "zh-CN" : "en";
  }, [locale]);

  useEffect(() => {
    document.documentElement.dataset.stubTheme = resolvedTheme;
    document.documentElement.style.colorScheme = resolvedTheme;
    document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach(meta => {
      meta.content = resolvedTheme === "dark" ? "#171511" : "#f6f1e7";
    });
  }, [resolvedTheme]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (page !== "review") keyboard.hide();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const mediaUrl = (id?: string) => (id ? mediaUrls[id] : undefined);

  const navigateMain = (tab: MainTab) => {
    keyboard.hide();
    setActiveTab(tab);
    setPage(tab);
    setError("");
  };

  const navigate = (next: Page) => {
    keyboard.hide();
    setError("");
    setPage(next);
  };

  const openDetail = (id: string, from: MainTab = activeTab, trigger?: HTMLButtonElement) => {
    ticketOrigin.current = trigger && !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? trigger.querySelector(".film-print")?.getBoundingClientRect() ?? null
      : null;
    setSelectedId(id);
    setFromBook(page === "tripBook");
    setReturnTab(from);
    navigate("detail");
  };

  const startEditing = (record: StubRecord) => {
    if (record.source !== "user") return;
    const toPending = (id: string, role: MediaRole): PendingMedia | null => {
      const asset = userMedia.find((item) => item.id === id);
      const preview = mediaUrl(id);
      if (!asset?.blob || !preview) return null;
      return {
        id: asset.id,
        role,
        blob: asset.blob,
        preview,
        name: asset.name ?? `${record.title}.jpg`,
        ownsPreview: false,
      };
    };
    const primary = toPending(record.primaryMediaId, "ticket");
    if (!primary) {
      setToast(txt("原票据图片还没有准备好", "The original ticket image is not ready yet"));
      return;
    }
    const base = makeEmptyDraft();
    const poster = record.posterMediaId && record.posterMediaId !== "media-seed-movie-poster"
      ? toPending(record.posterMediaId, "poster")
      : null;
    const attachments = record.attachmentIds
      .map((id) => toPending(id, "memory-photo"))
      .filter((asset): asset is PendingMedia => Boolean(asset));
    const existingTrip = allTripItems.find((item) => item.stubId === record.id)?.tripId ?? "";
    const next: DraftStub = {
      ...base,
      editingId: record.id,
      originalAttachmentIds: [...record.attachmentIds],
      originalPosterMediaId: record.posterMediaId,
      title: record.title,
      date: record.occurredOn,
      category: record.category,
      subtype: record.subtype ?? "unknown",
      note: record.note,
      tags: [...record.tags],
      primary,
      attachments,
      poster,
      useSuggestedPoster: record.posterMediaId === "media-seed-movie-poster",
      tripId: existingTrip,
      originalTripId: existingTrip,
    };
    if (record.details.kind === "movie") {
      next.movieFormats = record.tags.filter(tag => tag.startsWith("format:")).map(tag => tag.slice(7));
      next.movieCinema = record.details.cinema;
      next.showtime = record.details.showtime || "";
      next.movieHall = record.details.hall;
      next.movieSeat = record.details.seat;
    } else if (record.details.kind === "flight") {
      next.airline = record.details.airline;
      next.airlineCode = record.details.airlineCode;
      next.flightNumber = record.details.flightNumber;
      next.aircraft = record.details.aircraft;
      next.cabin = record.details.cabin;
      next.boarding = record.details.boarding || "";
      next.gate = record.details.gate || "";
      next.flightSeat = record.details.seat;
      next.departure = record.details.departure;
      next.arrival = record.details.arrival;
      next.departureTime = record.details.departureTime;
      next.arrivalTime = record.details.arrivalTime;
    } else if (record.details.kind === "train") {
      next.trainOperator = record.details.operator;
      next.trainNumber = record.details.trainNumber;
      next.trainClass = record.details.seatClass;
      next.trainCoach = record.details.coach;
      next.trainSeat = record.details.seat;
      next.departure = record.details.departure;
      next.arrival = record.details.arrival;
      next.departureTime = record.details.departureTime;
    } else {
      next.location = record.details.location;
      next.hotelBrand = record.details.hotelBrand || "其他酒店";
      next.item = record.details.item || "";
      next.amount = record.details.amount || "";
    }
    setDraft(next);
    setSelectedId(record.id);
    navigate("review");
  };

  const cancelDraft = () => {
    [draft.primary, ...draft.attachments, ...(draft.poster ? [draft.poster] : [])]
      .filter((asset): asset is PendingMedia => Boolean(asset?.ownsPreview))
      .forEach((asset) => URL.revokeObjectURL(asset.preview));
    const wasEditing = Boolean(draft.editingId);
    setDraft(makeEmptyDraft());
    navigate(wasEditing ? "detail" : "import");
  };

  const handlePrimaryFile = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError(txt("请选择图片格式的票据", "Please choose an image file"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const primary = await readAndResizeImage(file, "ticket");
      setDraft({ ...makeEmptyDraft(), primary });
      navigate("review");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : txt("这张图片暂时无法读取", "This image could not be read"));
    } finally {
      setBusy(false);
      if (cameraInput.current) cameraInput.current.value = "";
      if (libraryInput.current) libraryInput.current.value = "";
    }
  };

  const handleAttachments = async (files?: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    setError("");
    try {
      const selected = [...files].filter((file) => file.type.startsWith("image/")).slice(0, 6 - draft.attachments.length);
      const assets = await Promise.all(selected.map((file) => readAndResizeImage(file, "memory-photo")));
      setDraft((current) => ({ ...current, attachments: [...current.attachments, ...assets] }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : txt("照片暂时无法读取", "Photos could not be read"));
    } finally {
      setBusy(false);
      if (attachmentInput.current) attachmentInput.current.value = "";
    }
  };

  const handlePosterFile = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      const poster = await readAndResizeImage(file, "poster");
      setDraft((current) => {
        if (current.poster?.ownsPreview) URL.revokeObjectURL(current.poster.preview);
        return { ...current, poster, useSuggestedPoster: false };
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : txt("海报暂时无法读取", "Poster could not be read"));
    } finally {
      setBusy(false);
      if (posterInput.current) posterInput.current.value = "";
    }
  };

  const toggleSuggestedPoster = () => {
    if (!posterCandidate) return;
    setDraft((current) => {
      if (current.poster?.ownsPreview) URL.revokeObjectURL(current.poster.preview);
      return { ...current, poster: null, useSuggestedPoster: current.poster ? true : !current.useSuggestedPoster };
    });
  };

  const toggleDraftTag = (tag: string) => {
    setDraft((current) => {
      const tags = current.tags.includes(tag) ? current.tags.filter((value) => value !== tag) : [...current.tags, tag];
      return { ...current, tags, movieFormats: tags.filter((value) => value.startsWith("format:")).map((value) => value.slice(7)) };
    });
  };

  const resolveTag = (value: string) => {
    const name = normalizedTagName(value);
    return [...tagLibrary, ...draft.tags].find((tag) => [tagLabel(tag, "zh"), tagLabel(tag, "en")].some((label) => normalizedTagName(label).toLocaleLowerCase() === name.toLocaleLowerCase())) ?? `custom:${name}`;
  };

  const openDetailTags = () => {
    if (!selectedRecord) return;
    setTagError(""); setTagName(""); setDetailTags(selectedRecord.tags);
  };
  const saveDetailTags = async () => {
    if (!selectedRecord || !detailTags || tagBusy || !db) return;
    const name = normalizedTagName(tagName);
    const extra = name ? resolveTag(name) : null;
    if (extra?.startsWith("format:")) {
      setTagError(txt("放映制式随票面保存", "Formats belong to the movie ticket"));
      return;
    }
    const tags = [...new Set(extra ? [...detailTags, extra] : detailTags)];
    const nextTags = [...new Set([...customTags, ...tags.filter(t=>t.startsWith("custom:"))])];
    const sample = selectedRecord.source === "sample";
    const nextSamples = sample ? {...sampleTags, [selectedRecord.id]: tags} : sampleTags;
    setTagBusy(true);
    try {
      const transaction = db.transaction(sample ? ["settings"] : ["settings","records"], "readwrite");
      const done = transactionDone(transaction);
      const settings = transaction.objectStore("settings");
      settings.put({ key:"custom-tags-v1", value:nextTags });
      let updated: StubRecord | undefined;
      if (sample) settings.put({ key:SAMPLE_TAG_KEY, value:nextSamples });
      else {
        const records = transaction.objectStore("records");
        const read = records.get(selectedRecord.id);
        read.onsuccess = () => {
          if (!read.result) { transaction.abort(); return; }
          updated = {...read.result, tags, updatedAt:new Date().toISOString()};
          records.put(updated);
        };
      }
      await done;
      if (updated) setUserRecords(rows=>rows.map(r=>r.id===selectedRecord.id ? updated! : r));
      setSampleTags(nextSamples); setCustomTags(nextTags);
      setDetailTags(null); setTagName(""); setTagError(""); keyboard.hide();
    } catch { setTagError(txt("未能保存标签，请重试", "Could not save tags. Try again.")); }
    finally { setTagBusy(false); }
  };

  const addCustomTag = () => {
    const name = normalizedTagName(draft.tagInput);
    if (!name || name.length > 24) { setError(txt("标签请填写 1–24 个字符", "Use 1–24 characters per tag")); return; }
    const tag = resolveTag(name);
    if (tag.startsWith("format:") && draft.category !== "movie") { setError(txt("请在电影票分类下添加放映制式", "Movie formats are available for movie tickets")); return; }
    setDraft((current) => {
      const tags = [...new Set([...current.tags, tag])];
      return { ...current, tags, tagInput: "", movieFormats: tags.filter((value) => value.startsWith("format:")).map((value) => value.slice(7)) };
    });
    setError("");
  };

  const changeCategory = (category: CategoryId) => {
    keyboard.hide();
    setDraft((current) => ({ ...current, category, subtype: category === "flight" || category === "train" ? category : "unknown", tags: category === "movie" ? current.tags : current.tags.filter((tag) => !tag.startsWith("format:")), movieFormats: category === "movie" ? current.movieFormats : [] }));
  };

  // Rename/delete updates the tag catalog and every user record in one transaction.
  const updateTagLibrary = async (remove = false) => {
    if (!db || tagBusy) return;
    const name = normalizedTagName(tagName);
    if (!remove && (!name || name.length > 24)) { setTagError(txt("标签请填写 1–24 个字符", "Use 1–24 characters")); return; }
    const oldTag = remove ? deletingTag : editingTag;
    const resolvedTag = resolveTag(name);
    const nextTag = remove ? null : resolvedTag === oldTag && oldTag?.startsWith("custom:") ? `custom:${name}` : resolvedTag;
    if (nextTag?.startsWith("format:")) { setTagError(txt("放映制式请在电影票编辑页选择", "Select formats in the movie editor")); return; }
    const nextSamples = Object.fromEntries(Object.entries(sampleTags).map(([id, tags]) => [id,
      [...new Set(tags.flatMap(tag => tag === oldTag ? nextTag ? [nextTag] : [] : [tag]))],
    ]));
    const nextRecords = userRecords.map((record) => oldTag && record.tags.includes(oldTag) ? { ...record, tags: [...new Set(record.tags.flatMap((tag) => tag === oldTag ? nextTag ? [nextTag] : [] : [tag]))], updatedAt: new Date().toISOString() } : record);
    const nextTags = [...new Set([...customTags, ...availableTags.filter((tag) => tag.startsWith("custom:")), ...(nextTag?.startsWith("custom:") ? [nextTag] : [])])].filter((tag) => tag !== oldTag || tag === nextTag);
    setTagBusy(true); setTagError("");
    try {
      const transaction = db.transaction(["records", "settings"], "readwrite");
      const done = transactionDone(transaction);
      nextRecords.forEach((record, index) => { if (record !== userRecords[index]) transaction.objectStore("records").put(record); });
      transaction.objectStore("settings").put({ key: "custom-tags-v1", value: nextTags });
      transaction.objectStore("settings").put({key:SAMPLE_TAG_KEY, value:nextSamples});
      await done;
      setUserRecords(nextRecords); setCustomTags(nextTags); setSampleTags(nextSamples);
      setDraft((current) => ({ ...current, tags: [...new Set(current.tags.flatMap((tag) => tag === oldTag ? nextTag ? [nextTag] : [] : [tag]))] }));
      if (tagFilter === oldTag) setTagFilter(nextTag ?? "all");
      if (wallTagFilter === oldTag) setWallTagFilter(nextTag ?? "all");
      if (reviewTag === oldTag) setReviewTag(nextTag ?? "all");
      setTagName(""); setEditingTag(null); setDeletingTag(null);
      setToast(remove ? txt("标签已移除，存根仍然保留", "Tag removed; stubs kept") : txt("标签已保存，关联存根已同步", "Tag saved across linked stubs"));
    } catch { setTagError(txt("保存失败，请重试；原有资料未更改", "Save failed. Your original library is unchanged.")); }
    finally { setTagBusy(false); }
  };

  const buildDetails = (): StubDetails => {
    if (draft.category === "movie") {
      return {
        kind: "movie",
        showtime: draft.showtime,
        filmTitle: draft.title,
        cinema: draft.movieCinema,
        hall: draft.movieHall,
        seat: draft.movieSeat,
        formatIds: draft.movieFormats,
      };
    }
    if (draft.category === "flight") {
      return {
        kind: "flight",
        airline: draft.airline,
        airlineCode: draft.airlineCode.toUpperCase(),
        flightNumber: draft.flightNumber.toUpperCase(),
        boarding: draft.boarding,
        gate: draft.gate,
        aircraft: draft.aircraft,
        cabin: draft.cabin,
        seat: draft.flightSeat.toUpperCase(),
        departure: draft.departure.toUpperCase(),
        arrival: draft.arrival.toUpperCase(),
        departureTime: draft.departureTime,
        arrivalTime: draft.arrivalTime,
      };
    }
    if (draft.category === "train") {
      return {
        kind: "train",
        operator: draft.trainOperator,
        trainNumber: draft.trainNumber.toUpperCase(),
        seatClass: draft.trainClass,
        coach: draft.trainCoach,
        seat: draft.trainSeat,
        departure: draft.departure,
        arrival: draft.arrival,
        departureTime: draft.departureTime,
      };
    }
    if(draft.category==="hotel") return {kind:"generic",location:draft.location,hotelBrand:draft.hotelBrand};
    if(draft.category==="shopping" || draft.category==="food") return {kind:"generic",location:draft.location,item:draft.item,amount:draft.amount};
    return { kind: "generic", location: draft.location };
  };

  const saveDraft = async () => {
    if (!draft.title.trim()) {
      setError(txt("给这张存根起一个名字吧", "Give this stub a title"));
      return;
    }
    if (!draft.primary) {
      setError(txt("先放入一张票据图片", "Add a ticket image first"));
      return;
    }
    if (!db) {
      setError(txt("本地资料库尚未准备好", "The local library is not ready"));
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date) || Number.isNaN(parseLocalDay(draft.date).getTime()) || toDayKey(parseLocalDay(draft.date)) !== draft.date) {
      setError(txt("请选择有效的日期", "Choose a valid date")); return;
    }
    if (draft.tagInput.trim()) { setError(txt("请先添加输入的标签，或清空输入框再保存", "Add the pending tag or clear the input before saving")); return; }
    if (busy) return;
    setBusy(true);
    setError("");
    const timestamp = new Date().toISOString();
    const existingRecord = draft.editingId ? userRecords.find((item) => item.id === draft.editingId) : undefined;
    const posterMediaId = draft.poster?.id ?? (draft.category === "movie" && draft.useSuggestedPoster && posterCandidate ? posterCandidate.mediaId : undefined);
    const record: StubRecord = {
      schemaVersion: 2,
      id: existingRecord?.id ?? `stub-${Date.now()}`,
      source: "user",
      title: draft.title.trim(),
      occurredOn: draft.date,
      category: draft.category,
      subtype: ["travel", "flight", "train"].includes(draft.category) ? draft.subtype : undefined,
      note: draft.note.trim(),
      tags: draft.tags,
      primaryMediaId: draft.primary.id,
      attachmentIds: draft.attachments.map((asset) => asset.id),
      posterMediaId,
      details: buildDetails(),
      createdAt: existingRecord?.createdAt ?? timestamp,
      updatedAt: timestamp,
    };
    const media = [...(existingRecord ? [] : [draft.primary]), ...draft.attachments, ...(draft.poster ? [draft.poster] : [])].map<MediaAsset>((asset) => ({
      id: asset.id,
      role: asset.role,
      source: "upload",
      blob: asset.blob,
      name: asset.name,
      createdAt: timestamp,
    }));
    const nextMediaIds = new Set([record.primaryMediaId, ...record.attachmentIds, ...(record.posterMediaId ? [record.posterMediaId] : [])]);
    const removedMediaIds = [...draft.originalAttachmentIds, ...(draft.originalPosterMediaId ? [draft.originalPosterMediaId] : [])]
      .filter((id) => id !== "media-seed-movie-poster" && !nextMediaIds.has(id));
    const existingTripCount = allTripItems.filter((item) => item.tripId === draft.tripId).length;
    const currentRecordTripItems = allTripItems.filter((item) => item.stubId === record.id);
    const matchingTripItem = currentRecordTripItems.find((item) => item.tripId === draft.tripId);
    const tripItem = draft.tripId && !matchingTripItem ? {
      id: `trip-item-${draft.tripId}-${record.id}`,
      tripId: draft.tripId,
      stubId: record.id,
      order: existingTripCount + 1,
      day: 1,
      caption: "",
      rotation: 0,
      scale: 1,
    } satisfies TripItem : undefined;
    // The single-book picker only owns the link it showed when editing began.
    const removedTripItemIds = currentRecordTripItems
      .filter(item => item.tripId === draft.originalTripId && item.tripId !== draft.tripId)
      .map(item => item.id);
    try {
      const savedCustomTags = [...new Set([...customTags, ...availableTags, ...record.tags])].filter((tag) => tag.startsWith("custom:"));
      await saveRecordBundle(db, record, media, tripItem, removedMediaIds, removedTripItemIds, savedCustomTags);
      setCustomTags(savedCustomTags);
      setUserRecords((current) => [record, ...current.filter((item) => item.id !== record.id)]);
      setUserMedia((current) => [...media, ...current.filter((item) => !removedMediaIds.includes(item.id) && !media.some((asset) => asset.id === item.id))]);
      setUserTripItems((current) => {
        const kept = current.filter((item) => !removedTripItemIds.includes(item.id) && item.id !== tripItem?.id);
        return tripItem ? [...kept, tripItem] : kept;
      });
      [draft.primary, ...draft.attachments, ...(draft.poster ? [draft.poster] : [])]
        .filter((asset) => asset.ownsPreview)
        .forEach((asset) => URL.revokeObjectURL(asset.preview));
      setDraft(makeEmptyDraft());
      setFilter("all");
      setTagFilter("all");
      setSearch("");
      if (existingRecord) {
        setSelectedId(record.id);
        navigate("detail");
        setToast(txt("这张存根已经更新", "Stub updated"));
      } else {
        navigateMain("home");
        setToast(txt("已为这一天留存根", "Stub saved to this day"));
      }
    } catch {
      setError(txt("保存没有完成，请再试一次", "Save did not finish. Please try again"));
    } finally {
      setBusy(false);
    }
  };

  const addSelectedToTrip = async (tripId: string) => {
    if (!selectedRecord || !db) return;
    const existing = allTripItems.find((item) => item.tripId === tripId && item.stubId === selectedRecord.id);
    if (existing) {
      setTripPickerOpen(false);
      setToast(txt("这张已经在旅册里了", "This stub is already in the trip book"));
      return;
    }
    const item: TripItem = {
      id: `trip-item-${tripId}-${selectedRecord.id}`,
      tripId,
      stubId: selectedRecord.id,
      order: allTripItems.filter((value) => value.tripId === tripId).length + 1,
      day: 1,
      caption: "",
      rotation: 0,
      scale: 1,
    };
    try {
      await saveTripItem(db, item);
      setUserTripItems((current) => [...current, item]);
      setTripPickerOpen(false);
      setToast(txt("已收进旅册，原存根仍在首页", "Added to the trip book; the original stays on Home"));
    } catch {
      setToast(txt("暂时没有收进去", "Could not add it yet"));
    }
  };

  const createTrip = async () => {
    if (!newTrip.title.trim() || !db) return;
    const trip: TripBook = {
      id: `trip-${Date.now()}`,
      source: "user",
      title: newTrip.title.trim(),
      startDate: newTrip.startDate,
      endDate: newTrip.endDate,
      route: newTrip.route.trim(),
      note: newTrip.note.trim(),
    };
    try {
      await saveTripBook(db, trip);
      setUserTrips((current) => [trip, ...current]);
      setSelectedTripId(trip.id);
      setNewTrip({ title: "", startDate: getLocalDate(), endDate: getLocalDate(), route: "", note: "" });
      setTripCreateOpen(false);
      setTripMode("books");
      setToast(txt("新旅册已经放上书架", "Your new trip book is on the shelf"));
    } catch {
      setToast(txt("旅册暂时没有保存", "The trip book could not be saved"));
    }
  };

  const removeSelected = async () => {
    if (!selectedRecord || selectedRecord.source !== "user" || !db) return;
    try {
      await deleteRecordBundle(db, selectedRecord);
      setUserRecords((current) => current.filter((record) => record.id !== selectedRecord.id));
      setUserMedia((current) => current.filter((asset) => ![selectedRecord.primaryMediaId, selectedRecord.posterMediaId, ...selectedRecord.attachmentIds].includes(asset.id)));
      setUserTripItems((current) => current.filter((item) => item.stubId !== selectedRecord.id));
      setSelectedId(null);
      navigateMain(returnTab);
      setToast(txt("这张存根已移除，旧版底稿仍保留", "Stub removed; the legacy fallback remains untouched"));
    } catch {
      setToast(txt("暂时无法移除", "Could not remove it yet"));
    }
  };

  const exportArchive = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      schemaVersion: 2,
      records: userRecords,
      trips: userTrips,
      tripItems: userTripItems,
      note: "Media blobs remain in the local IndexedDB demo.",
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `stub-archive-${getLocalDate()}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setToast(txt("资料索引已导出", "Archive index exported"));
  };

  const renderThemeSwitch = () => (
    <label className="icon-button theme-switch" title={txt("切换外观", "Change appearance")}>
      {themeOptions.find(option => option.id === theme)?.icon}
      <select aria-label={txt("外观模式", "Appearance")} value={theme}
        onChange={event => setTheme(event.target.value as ThemeSetting)}>
        {themeOptions.map(option => (
          <option key={option.id} value={option.id}>{locale === "zh" ? option.zh : option.en}</option>
        ))}
      </select>
    </label>
  );

  const renderBrandHeader = (showFilter = true) => (
    <header className="brand-header">
      <div>
        <p className="brand-name">Stub</p>
        <p className="brand-cn">{txt("生活存根", "LIFE ARCHIVE")}</p>
      </div>
      <div className="header-tools">
        {!iosPresentation && <a className="mobile-demo-link" href="/ios">{txt("手机版体验", "iOS demo")}</a>}
        {renderThemeSwitch()}
        <button className="mini-language" type="button" onClick={() => setLocale((value) => (value === "zh" ? "en" : "zh"))} aria-label={txt("切换英文", "Switch to Chinese")} aria-pressed={locale === "en"}>
          {locale === "zh" ? "EN" : "中"}
        </button>
        {showFilter ? (
          <button className="icon-button filter-button" type="button" onClick={() => setFilterOpen(true)} aria-label={txt("筛选存根", "Filter stubs")} data-testid="filter-button">
            <ListBulletIcon width={22} height={22} />
          </button>
        ) : null}
      </div>
    </header>
  );

  const themeOptions: Array<{ id: ThemeSetting; zh: string; en: string; icon: React.ReactNode }> = [
    { id: "light", zh: "浅色", en: "Light", icon: <SunIcon /> },
    { id: "dark", zh: "深色", en: "Dark", icon: <MoonIcon /> },
    { id: "system", zh: "跟随系统", en: "System", icon: <DesktopIcon /> },
  ];

  return (
    <div className="stub-app" data-ios-preview={iosPresentation} data-theme={resolvedTheme} lang={locale === "zh" ? "zh-CN" : "en"}>
      {page === "home" ? (
        <>
          <MobileScroll key="home" className="app-screen stub-scroll">
            <main className="stub-home" data-testid="home-screen">
              {renderBrandHeader(true)}
              <section className="month-intro" aria-labelledby="month-title">
                <p className="month-eyebrow">YOUR EVERYDAY ARCHIVE</p>
                <h1 className="month-title" id="month-title">
                  {locale === "zh" ? <><span>把日子，</span><wbr /><span>留在这里。</span></> : "Keep a little of life."}
                </h1>
                <p className="month-caption">{txt("记录生活，留住每个瞬间。", "Keep the small proofs that life happened.")}</p>
                {filter !== "all" || tagFilter !== "all" ? <p className="filter-label">{txt("正在查看", "Viewing")}: {[filter !== "all" ? categoryLabel(filter, locale) : "", tagFilter !== "all" ? tagLabel(tagFilter, locale) : ""].filter(Boolean).join(" · ")}</p> : null}
              </section>

              <div className="library-search"><KeyboardInput aria-label={txt("搜索存根", "Search stubs")} placeholder={txt("搜索标题、地点或标签…", "Search title, place or tag…")} value={search} onChange={(event) => setSearch(event.target.value)} onBlur={() => keyboard.hide()} />{search ? <button type="button" aria-label={txt("清空搜索", "Clear search")} onClick={() => setSearch("")}><Cross2Icon /></button> : null}<button type="button" className="text-action" onClick={() => setTagManagerOpen(true)}>{txt("标签管理", "Manage tags")}</button></div>
              <p className="library-caption">{txt(`${userRecords.length} 张收藏 · ${sampleRecordCount} 张示例`, `${userRecords.length} saved · ${sampleRecordCount} samples`)}</p>
              {loading ? (
                <section className="loading-paper"><span />{txt("正在打开你的存根盒…", "Opening your stub box…")}</section>
              ) : visibleRecords.length ? (
                <section className="stub-timeline" aria-label={txt("我的存根", "My stubs")}>
                  {visibleRecords.map((record, index) => (
                    <article className={index === 0 ? "stub-entry featured-entry" : "stub-entry"} key={record.id}>
                      <button className="ticket-button" type="button" onClick={(event) => openDetail(record.id, "home", event.currentTarget)}>
                        {record.category !== "hotel" && mediaUrl(record.primaryMediaId) &&
                          <img className="print-peek" src={mediaUrl(record.primaryMediaId)} loading="lazy" alt="" draggable={false}/>}
                        <DigitalPass record={record} locale={locale} />
                      </button>
                      {index === 0 && recordNote(record, locale) && <p className="pass-note">{recordNote(record, locale)}</p>}
                    </article>
                  ))}
                </section>
              ) : (
                <section className="empty-state"><p>{txt("这里还没有符合筛选的存根。", "No stubs match these filters yet.")}</p><button type="button" onClick={() => { setFilter("all"); setTagFilter("all"); setSearch(""); }}>{txt("查看全部", "View all")}</button></section>
              )}
              {storageError ? <p className="storage-warning">{txt("本地资料库没有打开；请保留当前页面并稍后重试。", "The local library did not open. Keep this page and try again later.")}</p> : null}
            </main>
          </MobileScroll>
          <BottomNav active="home" locale={locale} onNavigate={navigateMain} onAdd={() => navigate("import")} />
        </>
      ) : null}

      {page === "trips" ? (
        <>
          <MobileScroll key="trips" className="app-screen stub-scroll">
            <main className="trip-home" data-testid="trips-screen">
              {renderBrandHeader(false)}
              <section className="trip-intro">
                <p className="section-eyebrow">TRIP BOOKS</p>
                <div className="section-title-row">
                  <div><h1>{txt("旅册", "Journeys")}</h1><p>{txt("选一本旅册，沿着足迹翻看那几天。", "Choose a book to revisit your journey.")}</p></div>
                  <button className="icon-button small" type="button" onClick={() => setTripCreateOpen(true)} aria-label={txt("新建旅册", "New trip book")}><PlusIcon /></button>
                </div>
              </section>
              <div className="segmented-control" role="tablist">
                <button type="button" role="tab" aria-selected={tripMode === "map"} className={tripMode === "map" ? "selected" : ""} onClick={() => setTripMode("map")}>{txt("地图", "Map")}</button>
                <button type="button" role="tab" aria-selected={tripMode === "books"} className={tripMode === "books" ? "selected" : ""} onClick={() => setTripMode("books")}>{txt("书架", "Books")}</button>
              </div>

              {tripMode === "map" ? (
                <section className="journey-atlas">
                  <label className="atlas-choice">{txt("当前旅册", "Trip book")}
                    <select value={selectedTrip.id} onChange={event => { setSelectedTripId(event.target.value); setStop(""); setExpanded(false); }}>
                      {allTrips.map(trip => <option key={trip.id} value={trip.id}>{tripTitle(trip, locale)}</option>)}
                    </select>
                  </label>
                  {selectedTrip.id === seedTrip.id ? (
                    <div className="route-print" role="group" aria-label={txt("东京旅册示意图", "Tokyo trip diagram")}>
                      <img src="/stub-assets/journey-sketch.svg" alt="" draggable={false} />
                      {stops.map(({name, key}) => <button type="button" key={key} aria-pressed={stop === key}
                        onClick={() => { setStop(stop === key ? "" : key); setExpanded(true); }}>{name}</button>)}
                    </div>
                  ) : <p className="route-fallback">{selectedTrip.route || txt("尚无路线资料，以下按旅册顺序展示。", "No route yet. Showing book order.")}</p>}
                  <div className="atlas-sheet">
                    <button type="button" className="atlas-toggle" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
                      <span><small>{formatDate(selectedTrip.startDate, locale)} — {formatDate(selectedTrip.endDate, locale)}</small>
                        <strong>{tripTitle(selectedTrip, locale)}</strong></span>
                      <span>{selectedTripRecords.length} {txt("张", "stubs")} · {expanded ? txt("收起", "Less") : txt("展开", "More")}</span>
                    </button>
                    {expanded && <>
                      {currentStop && <button type="button" className="text-action" onClick={() => setStop("")}>{currentStop.name} · {txt("查看全部地点", "Show all stops")}</button>}
                      {chapter.length ? chapter.map(({record}) => <button key={record.id} className="chapter-row" type="button" onClick={() => openDetail(record.id, "trips")}>
                        <time>{record.occurredOn.slice(5)}</time><strong>{recordTitle(record, locale)}</strong><ChevronRightIcon />
                      </button>) : <p>{txt("旅册还没有存根。打开一张存根，选择「收进旅册」。", "Open a stub and choose Add to trip book.")}</p>}
                    </>}
                    <button className="atlas-open" type="button" onClick={() => navigate("tripBook")}>{txt("打开旅册", "Open book")}<ChevronRightIcon /></button>
                  </div>
                </section>
              ) : (
                <section className="book-shelf">
                  {allTrips.map((trip) => {
                    const count = allTripItems.filter((item) => item.tripId === trip.id).length;
                    return (
                      <button className="shelf-book" type="button" key={trip.id} onClick={() => { setSelectedTripId(trip.id); navigate("tripBook"); }}>
                        <span className="book-spine">STUB · {new Date(trip.startDate).getFullYear()}</span>
                        <span className="book-copy"><small>{formatDate(trip.startDate, locale)}—{formatDate(trip.endDate, locale)}</small><strong>{tripTitle(trip, locale)}</strong><em>{(locale === "en" && trip.routeEn ? trip.routeEn : trip.route) || txt("等待一条路线", "A route waiting to happen")}</em><b>{count} {txt("枚", "stubs")}</b></span>
                        <ChevronRightIcon />
                      </button>
                    );
                  })}
                  <button className="new-book-card" type="button" onClick={() => setTripCreateOpen(true)}><CardStackPlusIcon />{txt("新建一本旅册", "Create a trip book")}</button>
                </section>
              )}
            </main>
          </MobileScroll>
          <BottomNav active="trips" locale={locale} onNavigate={navigateMain} onAdd={() => navigate("import")} />
        </>
      ) : null}

      {page === "wall" ? (
        <>
          <MobileScroll key="wall" className="app-screen stub-scroll">
            <main className="wall-page" data-testid="wall-screen">
              {renderBrandHeader(false)}
              <section className="wall-intro"><p className="section-eyebrow">THE STUB WALL</p><h1>{txt("存根墙", "The Wall")}</h1></section>
              <Carousel ariaLabel={txt("存根墙筛选", "Wall filters")} className="wall-filter-carousel" contentClassName="wall-filter-track">
                {browseCategories.map((value) => (
                  <button key={value} type="button" aria-pressed={wallFilter === value} className={wallFilter === value ? "wall-filter selected" : "wall-filter"} onClick={() => setWallFilter(value)}>
                    {value === "all" ? txt("全部", "All") : categoryLabel(value as CategoryId, locale)}
                  </button>
                ))}
              </Carousel>
              {wallFlights.filters}
              {wallTags.length > 0 && <>
                <p className="wall-filter-label">{txt("按标签", "BY TAG")}</p>
                <Carousel key={wallFilter} ariaLabel={txt("按标签筛选存根墙", "Filter Wall by tag")} className="wall-filter-carousel wall-tag-carousel" contentClassName="wall-filter-track">
                  {["all", ...wallTags].map((tag) => (
                    <button key={tag} type="button" aria-pressed={wallTagFilter === tag}
                      className={wallTagFilter === tag ? "wall-filter selected" : "wall-filter"} onClick={() => setWallTagFilter(tag)}>
                      {tag === "all" ? txt("全部标签", "All tags") : tagLabel(tag, locale)}
                    </button>
                  ))}
                </Carousel>
              </>}
              <p className="wall-count" role="status">
                {loading ? txt("正在读取存根…", "Loading…") : <>
                  {txt(`共 ${wallRecords.length} 张存根`, `${wallRecords.length} ${wallRecords.length === 1 ? "stub" : "stubs"}`)}
                  {wallSamples > 0 && txt(` · 含 ${wallSamples} 张示例`, ` · ${wallSamples} sample${wallSamples === 1 ? "" : "s"}`)}
                </>}
              </p>
              {!loading && !wallRecords.length && (
                <section className="empty-state">
                  <p>{wallFilter === "all" ? txt("暂无符合条件的存根。", "No matching stubs.") :
                    txt("还没有收藏「" + categoryLabel(wallFilter, locale) + "」。", "No stubs in " + categoryLabel(wallFilter, locale) + " yet.")}</p>
                  <button type="button" onClick={() => { setWallFilter("all"); setWallTagFilter("all"); }}>{txt("查看全部", "View all")}</button>
                </section>
              )}
              <section className="stub-wall" aria-label={txt("所有存根", "All stubs")}>
                {wallRecords.map((record, index) => (
                  <button className={`wall-tile wall-${record.category} wall-tile-${index % 3}`} type="button" key={record.id} onClick={(event) => openDetail(record.id, "wall", event.currentTarget)}>
                    <DigitalPass record={record} locale={locale} />
                  </button>
                ))}
              </section>
            </main>
          </MobileScroll>
          <BottomNav active="wall" locale={locale} onNavigate={navigateMain} onAdd={() => navigate("import")} />
        </>
      ) : null}

      {page === "profile" ? (
        <>
          <MobileScroll key="profile" className="app-screen stub-scroll">
            <main className="profile-page review-main" data-testid="profile-screen">
              <header className="brand-header">
                <div>
                  <p className="brand-name">Stub</p>
                  <p className="brand-cn">{txt("生活存根", "LIFE ARCHIVE")}</p>
                </div>
                <div className="header-tools">
                  {!iosPresentation && <a className="mobile-demo-link" href="/ios">{txt("手机版体验", "iOS demo")}</a>}
                  {renderThemeSwitch()}
                  <button className="mini-language" type="button" onClick={() => setLocale((value) => (value === "zh" ? "en" : "zh"))} aria-label={txt("切换英文", "Switch to Chinese")} aria-pressed={locale === "en"}>
                    {locale === "zh" ? "EN" : "中"}
                  </button>
                  <button className="icon-button" type="button" onClick={() => setSettingsOpen(true)} aria-label={txt("偏好设置", "Preferences")} data-testid="settings-button">
                    <MixerHorizontalIcon width={22} height={22} />
                  </button>
                </div>
              </header>

              <section className="review-hero">
                <p className="section-eyebrow">THE DAYS WE KEEP</p>
                <h1>{txt("有些日子，值得再过一次。", "Some days deserve a second look.")}</h1>
                <p>{txt("从一张票、一顿饭、一次出发，回到生活里的某个瞬间。", "A ticket, a meal, a departure. Find your way back to a moment.")}</p>
              </section>
              <div className="review-toolbar">
                <div className="review-source" aria-label={txt("回顾来源", "Review source")}>
                  <button type="button" aria-pressed={resolvedReviewSource === "user"} onClick={() => { setReviewSource("user"); setMemoryIndex(0); setReviewMonth("all"); setReviewCategory("all"); setReviewTag("all"); }}>{txt("我的收藏", "My collection")}</button>
                  <button type="button" aria-pressed={resolvedReviewSource === "sample"} onClick={() => { setReviewSource("sample"); setMemoryIndex(0); setReviewMonth("all"); setReviewCategory("all"); setReviewTag("all"); }}>{txt("示例回顾", "Example review")}</button>
                </div>
                <button className="text-action" type="button" onClick={() => setTagManagerOpen(true)}><ArchiveIcon />{txt("标签管理", "Manage tags")}</button>
              </div>
              {loading ? <section className="loading-paper"><span />{txt("正在整理你的回顾…", "Putting together your review…")}</section> : !reviewRecords.length ? (
                <section className="empty-state review-empty"><ArchiveIcon width={32} height={32} /><h2>{txt("下一段回忆，从一张存根开始。", "Your next memory starts with a stub.")}</h2><p>{txt("拍下或上传一张票据，保存后就能在这里按时间、分类和标签重温。", "Upload a ticket to revisit it by date, category and tags.")}</p><button type="button" onClick={() => navigate("import")}>{txt("留下一张", "Add a stub")}</button><button type="button" className="text-action" onClick={() => setReviewSource("sample")}>{txt("先看看示例回顾", "Explore an example first")}</button></section>
              ) : <>
                <div className="review-month-control"><label>{txt("翻到", "Open")}<select aria-label={txt("回顾月份", "Review month")} value={reviewMonth} onChange={(event) => { setReviewMonth(event.target.value); setReviewCategory("all"); setReviewTag("all"); setMemoryIndex(0); }}><option value="all">{txt("所有日子", "All dates")}</option>{reviewMonths.map((month) => <option key={month} value={month}>{reviewGroupLabel(month, "month", locale, getLocalDate())}</option>)}</select></label></div>
                <ArchivePassport records={periodRecords} sample={resolvedReviewSource === "sample"} locale={locale} />
                {memoryRecord ? <section className="memory-feature" aria-label={txt("重逢一段记忆", "Rediscover a memory")}>
                  <button type="button" className="memory-art" onClick={() => openDetail(memoryRecord.id, "profile")} aria-label={`${txt("重温", "Revisit")} ${recordTitle(memoryRecord, locale)}`}><DigitalPass record={memoryRecord} locale={locale} /></button>
                  <div className="memory-copy"><p className="section-eyebrow">{txt("与回忆重逢", "A MOMENT, AGAIN")}</p><time>{formatDate(memoryRecord.occurredOn, locale)}</time><h2>{recordTitle(memoryRecord, locale)}</h2><p>{recordNote(memoryRecord, locale) || txt("纸片很小，装得下那天的生活。", "A little piece of paper, a whole day within.")}</p><div className="memory-actions"><button type="button" className="text-action" onClick={() => openDetail(memoryRecord.id, "profile")}>{txt("打开这段记忆", "Open this memory")}<ChevronRightIcon /></button><button type="button" className="text-action" disabled={filteredReview.length < 2} onClick={() => setMemoryIndex((value) => value + 1)}>{txt("换一张", "Another moment")}</button></div></div>
                </section> : null}
                <section className="review-discovery"><div className="section-heading"><div><p className="section-eyebrow">LITTLE COLLECTIONS</p><h2>{txt("你留下的生活切片", "The little things you kept")}</h2></div><span>{txt("按分类找回", "Explore by category")}</span></div>
                  <div className="category-shelf"><button type="button" aria-pressed={reviewCategory === "all"} onClick={() => { setReviewCategory("all"); setMemoryIndex(0); }}><ArchiveIcon /><strong>{txt("全部存根", "All stubs")}</strong><span>{periodRecords.length}</span></button>{categoryIds.filter((category) => category !== "travel" || periodRecords.some((record) => record.category === "travel")).map((category) => { const count = periodRecords.filter((record) => record.category === category).length; return <button type="button" key={category} aria-pressed={reviewCategory === category} onClick={() => { setReviewCategory(category); setMemoryIndex(0); }}>{category === "flight" ? <PaperPlaneIcon /> : category === "movie" ? <ImageIcon /> : <ReaderIcon />}<strong>{categoryLabel(category, locale)}</strong><span>{count}</span></button>; })}</div>
                  {reviewFlights.filters}
                  {reviewTags.length ? <div className="review-tag-cloud"><span>{txt("记忆线索", "Memory clues")}</span><button type="button" aria-pressed={reviewTag === "all"} onClick={() => setReviewTag("all")}>{txt("全部标签", "All tags")}</button>{reviewTags.map((tag) => <button type="button" key={tag} aria-pressed={reviewTag === tag} onClick={() => { setReviewTag(reviewTag === tag ? "all" : tag); setMemoryIndex(0); }}>#{tagLabel(tag, locale)}</button>)}</div> : null}
                </section>
                <div className="section-heading archive-heading"><div><p className="section-eyebrow">YOUR MEMORY INDEX</p><h2>{txt("沿着时间，慢慢翻。", "Take your time, turn a page.")}</h2></div><div className="review-period-tabs" aria-label={txt("按周期查看", "Group by period")}>{(["day", "week", "month"] as ReviewPeriod[]).map((period) => <button key={period} type="button" aria-pressed={reviewPeriod === period} className={reviewPeriod === period ? "period-tab selected" : "period-tab"} onClick={() => setReviewPeriod(period)}>{period === "day" ? txt("日", "Day") : period === "week" ? txt("周", "Week") : txt("月", "Month")}</button>)}</div></div>
                <p className="library-caption">{txt(`找到 ${filteredReview.length} 张存根`, `${filteredReview.length} stubs found`)}{reviewCategory !== "all" || reviewTag !== "all" ? <button className="text-action" type="button" onClick={() => { setReviewCategory("all"); setReviewTag("all"); }}>{txt("清除分类与标签筛选", "Clear category and tag filters")}</button> : null}</p>
                {!filteredReview.length ? <section className="empty-state"><h2>{txt("这组线索下，还没有存根。", "No stubs match these clues yet.")}</h2><p>{txt("换个分类或标签，继续翻翻其他日子。", "Try a different category or tag.")}</p><button type="button" onClick={() => { setReviewCategory("all"); setReviewTag("all"); }}>{txt("查看这个时段的全部存根", "See all stubs in this period")}</button></section> : <section className="review-groups" aria-label={txt("历史回顾", "History")}>{reviewGroups.map((group) => <section className="review-group" key={group.key}><header className="review-group-header"><h2>{group.label}</h2><span>{txt(`${group.records.length} 张`, `${group.records.length} stubs`)}</span></header><div className="review-group-list">{group.records.map((record) => <button className="review-item" type="button" key={record.id} onClick={() => openDetail(record.id, "profile")} aria-label={`${txt("查看", "View")} ${recordTitle(record, locale)}`}><span className="date-stamp" aria-hidden="true">{record.occurredOn.slice(-2)}</span><span className="review-item-copy"><small>{categoryLabel(record.category, locale)} · {formatDate(record.occurredOn, locale)}</small><strong>{recordTitle(record, locale)}</strong><em>{record.tags.slice(0, 3).map((tag) => `#${tagLabel(tag, locale)}`).join(" · ")}</em></span><ChevronRightIcon /></button>)}</div></section>)}</section>}
              </>}
            </main>
          </MobileScroll>
          <BottomNav active="profile" locale={locale} onNavigate={navigateMain} onAdd={() => navigate("import")} />
        </>
      ) : null}

      {page === "import" ? (
        <MobileScroll key="import" className="app-screen stub-scroll">
          <main className="subpage import-page" data-testid="import-screen">
            <ScreenHeader title={txt("留下一张", "Add a stub")} onBack={() => navigateMain(activeTab)} />
            <section className="import-hero">
              <span className="import-icon" aria-hidden="true"><CameraIcon width={34} height={34} /></span>
              <h2>{txt("从一张票，做一枚存根", "Turn a ticket into a keepsake")}</h2>
            </section>
            <div className="import-actions">
              <button type="button" className="primary-cta import-action" onClick={() => cameraInput.current?.click()} disabled={busy} data-testid="camera-upload-button"><CameraIcon width={20} height={20} />{busy ? txt("正在处理…", "Processing…") : txt("拍摄票据", "Take a photo")}</button>
              <button type="button" className="secondary-action" onClick={() => libraryInput.current?.click()} disabled={busy} data-testid="library-upload-button"><ImageIcon width={20} height={20} />{txt("从相册选择", "Choose from library")}</button>
            </div>
            {error ? <p className="form-error" role="alert">{error}</p> : null}
            <div className="privacy-strip"><LockClosedIcon /><span>{txt("票据原图只保存在当前浏览器，不上传服务器。", "Originals stay in this browser. Nothing is uploaded.")}</span></div>
            <input ref={cameraInput} className="visually-hidden" type="file" accept="image/*" capture="environment" onChange={(event) => void handlePrimaryFile(event.target.files?.[0])} data-testid="camera-file-input" />
            <input ref={libraryInput} className="visually-hidden" type="file" accept="image/*" onChange={(event) => void handlePrimaryFile(event.target.files?.[0])} data-testid="library-file-input" />
          </main>
        </MobileScroll>
      ) : null}

      {page === "review" && draft.primary ? (
        <MobileScroll key="review" className="app-screen stub-scroll">
          <main className="subpage review-page" data-testid="review-screen">
            <ScreenHeader title={draft.editingId ? txt("编辑这张存根", "Edit this stub") : txt("补上这一天", "Complete this memory")} onBack={cancelDraft} />
            <DigitalPass locale={locale} full record={{ title: draft.title, category: draft.category, occurredOn: draft.date, tags: draft.tags, details: buildDetails() }} />
            {draft.category==="movie" && <ChainPicker value={draft.movieCinema} locale={locale} change={movieCinema=>setDraft(current=>({...current,movieCinema}))}/>}
            {draft.category==="hotel" && <HotelPicker value={draft.hotelBrand} locale={locale} change={hotelBrand=>setDraft(current=>({...current,hotelBrand}))}/>}
            <OriginalPhoto src={draft.primary.preview} locale={locale} />
            <div className="stub-form">
              <label className="form-field"><span>{draft.category === "movie" ? txt("片名", "Film title") : txt("标题", "Title")}</span><KeyboardInput value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} onBlur={() => keyboard.hide()} placeholder={txt("例如：深夜场电影票", "e.g. Late-night movie") } data-testid="title-input" /></label>
              <label className="form-field"><span>{txt("日期", "Date")}</span><KeyboardInput type="date" value={draft.date} onChange={(event) => setDraft((current) => ({ ...current, date: event.target.value }))} onBlur={() => keyboard.hide()} data-testid="date-input" /></label>
              <fieldset className="type-field category-editor"><legend>{txt("票据分类", "Category")}</legend><div className="type-options">{categoryIds.filter((category) => category !== "travel" || draft.category === "travel").map((category) => <button type="button" key={category} aria-pressed={draft.category === category} className={draft.category === category ? "type-chip selected" : "type-chip"} onClick={() => changeCategory(category)}>{categoryLabel(category, locale)}</button>)}</div></fieldset>

              {draft.category === "movie" ? (
                <section className="dynamic-fields">
                  <div className="form-section-title"><MagicWandIcon /><div><strong>{txt("电影信息", "Movie details")}</strong><small>{txt("在下方标签中选择 IMAX 等制式，之后可直接筛选。", "Select format tags below to find these tickets later.")}</small></div></div>

                  <label className="form-field"><span>{txt("影院", "Cinema")}</span><KeyboardInput value={draft.movieCinema} onChange={(event) => setDraft((current) => ({ ...current, movieCinema: event.target.value }))} onBlur={() => keyboard.hide()} placeholder={txt("影院名称","Cinema name")} /></label>
                  <label className="form-field"><span>{txt("放映时间", "Showtime")}</span><KeyboardInput value={draft.showtime} onChange={e=>setDraft({...draft,showtime:e.target.value})} onBlur={()=>keyboard.hide()} /></label>
                  <div className="field-pair"><label className="form-field"><span>{txt("影厅", "Hall")}</span><KeyboardInput value={draft.movieHall} onChange={(event) => setDraft((current) => ({ ...current, movieHall: event.target.value }))} onBlur={() => keyboard.hide()} placeholder={txt("6号厅", "Hall 6")} /></label><label className="form-field"><span>{txt("座位", "Seat")}</span><KeyboardInput value={draft.movieSeat} onChange={(event) => setDraft((current) => ({ ...current, movieSeat: event.target.value }))} onBlur={() => keyboard.hide()} placeholder="E07" /></label></div>
                  {draft.poster || posterCandidate ? (
                    <div className={draft.poster || draft.useSuggestedPoster ? "poster-match selected" : "poster-match"}>
                      <img src={draft.poster?.preview || posterCandidate?.src} alt={draft.poster ? txt("用户上传的电影海报", "User-uploaded movie poster") : txt("电影海报候选", "Poster candidate")} draggable={false} />
                      <div><small>{draft.poster ? <ImageIcon /> : <MagicWandIcon />}{draft.poster ? txt("手动封面", "Manual cover") : txt("本地片名匹配候选", "Offline title match")}</small><strong>{draft.poster ? draft.poster.name : locale === "zh" ? posterCandidate?.titleZh : posterCandidate?.titleEn}</strong><p>{draft.poster ? txt("这张海报只保存在当前浏览器。", "This poster stays in this browser.") : txt("Demo 只在内置片库命中片名时给出候选；未命中绝不套用错误海报。正式版再通过后端搜索并让你确认。", "The demo suggests a poster only when its offline catalog matches the title; it never applies an unrelated poster. Production search would run through a backend and require confirmation.")}</p><div>{posterCandidate ? <button type="button" onClick={toggleSuggestedPoster}>{!draft.poster && draft.useSuggestedPoster ? <CheckIcon /> : null}{draft.poster ? txt("改用候选", "Use match") : draft.useSuggestedPoster ? txt("已使用候选", "Match selected") : txt("使用候选", "Use match")}</button> : null}<button type="button" onClick={() => posterInput.current?.click()}>{draft.poster ? txt("更换海报", "Replace poster") : txt("上传海报", "Upload poster")}</button></div></div>
                    </div>
                  ) : (
                    <div className="poster-no-match" role="note"><MagicWandIcon /><div><strong>{txt("暂未找到可靠候选", "No reliable match yet")}</strong><p>{txt("当前 Demo 不会用相似片名冒充匹配。你可以继续保存票根，或手动上传海报。", "The demo will not guess from a vaguely similar title. Keep the ticket as-is or upload a poster manually.")}</p><button type="button" onClick={() => posterInput.current?.click()}>{txt("上传海报", "Upload poster")}</button></div></div>
                  )}
                  <input ref={posterInput} className="visually-hidden" type="file" accept="image/*" onChange={(event) => void handlePosterFile(event.target.files?.[0])} />
                </section>
              ) : null}

              {["travel", "flight", "train"].includes(draft.category) ? (
                <section className="dynamic-fields">

                  {draft.subtype === "flight" ? (
                    <>
                      <div className="form-section-title"><PaperPlaneIcon /><div><strong>{txt("航班信息", "Flight details")}</strong><small>{txt("把航班、出发和到达，留在同一张行程卡里。", "Keep your flight, departure and arrival together.")}</small></div></div>
                      <div className="field-pair"><label className="form-field"><span>{txt("航司", "Airline")}</span><KeyboardInput value={draft.airline} onChange={(event) => setDraft((current) => ({ ...current, airline: event.target.value }))} onBlur={() => keyboard.hide()} placeholder={txt("中国东方航空", "China Eastern")} /></label><label className="form-field"><span>{txt("二字码", "IATA code")}</span><KeyboardInput value={draft.airlineCode} onChange={(event) => setDraft((current) => ({ ...current, airlineCode: event.target.value.slice(0, 2) }))} onBlur={() => keyboard.hide()} placeholder="MU" /></label></div>
                      <div className="field-pair"><label className="form-field"><span>{txt("航班号", "Flight no.")}</span><KeyboardInput value={draft.flightNumber} onChange={(event) => setDraft((current) => ({ ...current, flightNumber: event.target.value }))} onBlur={() => keyboard.hide()} placeholder="MU5237" /></label><label className="form-field"><span>{txt("机型", "Aircraft")}</span><KeyboardInput value={draft.aircraft} onChange={(event) => setDraft((current) => ({ ...current, aircraft: event.target.value }))} onBlur={() => keyboard.hide()} placeholder="A320neo" /></label></div>
                      <div className="field-pair"><label className="form-field"><span>{txt("出发", "From")}</span><KeyboardInput value={draft.departure} onChange={(event) => setDraft((current) => ({ ...current, departure: event.target.value }))} onBlur={() => keyboard.hide()} placeholder="SHA" /></label><label className="form-field"><span>{txt("到达", "To")}</span><KeyboardInput value={draft.arrival} onChange={(event) => setDraft((current) => ({ ...current, arrival: event.target.value }))} onBlur={() => keyboard.hide()} placeholder="CTS" /></label></div>
                      <div className="field-pair"><label className="form-field"><span>{txt("起飞时间", "Departure")}</span><KeyboardInput value={draft.departureTime} onChange={(event) => setDraft((current) => ({ ...current, departureTime: event.target.value }))} onBlur={() => keyboard.hide()} placeholder="08:25" /></label><label className="form-field"><span>{txt("到达时间", "Arrival")}</span><KeyboardInput value={draft.arrivalTime} onChange={(event) => setDraft((current) => ({ ...current, arrivalTime: event.target.value }))} onBlur={() => keyboard.hide()} placeholder="13:05" /></label></div>
                      <fieldset className="type-field"><legend>{txt("舱位", "Cabin")}</legend><div className="type-options">{["economy", "premium", "business", "first"].map((value) => <button type="button" key={value} className={draft.cabin === value ? "type-chip selected" : "type-chip"} onClick={() => setDraft((current) => ({ ...current, cabin: current.cabin === value ? "" : value }))}>{cabinLabel(value, locale)}</button>)}</div></fieldset>
                  <label className="form-field"><span>{txt("登机时间", "Boarding")}</span><KeyboardInput value={draft.boarding} onChange={e=>setDraft({...draft,boarding:e.target.value})} onBlur={()=>keyboard.hide()} /></label>
                  <label className="form-field"><span>{txt("登机口", "Gate")}</span><KeyboardInput value={draft.gate} onChange={e=>setDraft({...draft,gate:e.target.value})} onBlur={()=>keyboard.hide()} /></label>
                      <label className="form-field"><span>{txt("座位", "Seat")}</span><KeyboardInput value={draft.flightSeat} onChange={(event) => setDraft((current) => ({ ...current, flightSeat: event.target.value }))} onBlur={() => keyboard.hide()} placeholder="12A" /></label>
                      <FlightCard locale={locale} details={{ kind: "flight", airline: draft.airline, airlineCode: draft.airlineCode, flightNumber: draft.flightNumber, aircraft: draft.aircraft, cabin: draft.cabin, seat: draft.flightSeat, departure: draft.departure, arrival: draft.arrival, departureTime: draft.departureTime, arrivalTime: draft.arrivalTime }} />
                    </>
                  ) : draft.subtype === "train" ? (
                    <>
                      <div className="form-section-title"><ReaderIcon /><div><strong>{txt("车票信息", "Train details")}</strong><small>{txt("车次、席别、车厢与座位分开保存。", "Train, class, coach and seat are stored separately.")}</small></div></div>
                      <div className="field-pair"><label className="form-field"><span>{txt("运营方", "Operator")}</span><KeyboardInput value={draft.trainOperator} onChange={(event) => setDraft((current) => ({ ...current, trainOperator: event.target.value }))} onBlur={() => keyboard.hide()} placeholder={txt("中国铁路", "China Railway")} /></label><label className="form-field"><span>{txt("车次", "Train no.")}</span><KeyboardInput value={draft.trainNumber} onChange={(event) => setDraft((current) => ({ ...current, trainNumber: event.target.value }))} onBlur={() => keyboard.hide()} placeholder="G7501" /></label></div>
                      <div className="field-pair"><label className="form-field"><span>{txt("出发站", "From")}</span><KeyboardInput value={draft.departure} onChange={(event) => setDraft((current) => ({ ...current, departure: event.target.value }))} onBlur={() => keyboard.hide()} placeholder={txt("杭州东", "Hangzhoudong")} /></label><label className="form-field"><span>{txt("到达站", "To")}</span><KeyboardInput value={draft.arrival} onChange={(event) => setDraft((current) => ({ ...current, arrival: event.target.value }))} onBlur={() => keyboard.hide()} placeholder={txt("苏州", "Suzhou")} /></label></div>
                      <fieldset className="type-field"><legend>{txt("席别", "Seat class")}</legend><div className="type-options">{["second", "first", "business", "sleeper"].map((value) => <button type="button" key={value} className={draft.trainClass === value ? "type-chip selected" : "type-chip"} onClick={() => setDraft((current) => ({ ...current, trainClass: current.trainClass === value ? "" : value }))}>{trainClassLabel(value, locale)}</button>)}</div></fieldset>
                      <div className="field-pair"><label className="form-field"><span>{txt("车厢", "Coach")}</span><KeyboardInput value={draft.trainCoach} onChange={(event) => setDraft((current) => ({ ...current, trainCoach: event.target.value }))} onBlur={() => keyboard.hide()} placeholder="02" /></label><label className="form-field"><span>{txt("座位", "Seat")}</span><KeyboardInput value={draft.trainSeat} onChange={(event) => setDraft((current) => ({ ...current, trainSeat: event.target.value }))} onBlur={() => keyboard.hide()} placeholder="08A" /></label></div>
                    </>
                  ) : (
                    <div className="travel-type-prompt" role="note">
                      <ReaderIcon />
                      <div><strong>{txt("先确认这是什么票", "Choose the travel type")}</strong><p>{txt("旧版导入不会猜测机票或车票，选定后再补充专属信息。", "Legacy imports are never guessed. Choose Flight or Train before adding its specific details.")}</p></div>
                    </div>
                  )}
                </section>
              ) : null}

              {draft.category==="other" && <p className="field-help">{txt("杯贴、排队号码纸、拍贴、借阅单、邮戳、胶卷冲洗单、停车票或集章卡，都可以留在这里。用标题记录这一天，用自定义标签归类。", "Keep cup labels, queue slips, photo strips, library receipts, postmarks, film lab slips, parking tickets or stamp cards here. Add a title and your own tags.")}</p>}
              {(draft.category==="shopping" || draft.category==="food") && <>
                <label className="form-field"><span>{draft.category==="food" ? txt("菜品","Dish") : txt("商品","Item")}</span><KeyboardInput value={draft.item} onChange={e=>setDraft({...draft,item:e.target.value})} onBlur={()=>keyboard.hide()}/></label>
                <label className="form-field"><span>{txt("合计（含币种）","Total with currency")}</span><KeyboardInput value={draft.amount} onChange={e=>setDraft({...draft,amount:e.target.value})} onBlur={()=>keyboard.hide()}/></label>
              </>}
              {!["movie", "travel", "flight", "train"].includes(draft.category) ? <label className="form-field"><span>{txt("地点", "Location")}</span><KeyboardInput value={draft.location} onChange={(event) => setDraft((current) => ({ ...current, location: event.target.value }))} onBlur={() => keyboard.hide()} placeholder={txt("例如：札幌 · 狸小路", "e.g. Sapporo · Tanukikoji")} /></label> : null}

              <section className="tag-editor">
                <div className="form-section-title"><ArchiveIcon /><div><strong>{txt("标签", "Tags")}</strong></div><button className="text-action" type="button" onClick={() => setTagManagerOpen(true)}>{txt("管理", "Manage")}</button></div>
                <div className="selected-tag-list" aria-label={txt("已选标签", "Selected tags")}>{draft.tags.length ? draft.tags.map((tag) => <button type="button" key={tag} className="type-chip selected" onClick={() => toggleDraftTag(tag)} aria-label={`${txt("移除标签", "Remove tag")} ${tagLabel(tag, locale)}`}>#{tagLabel(tag, locale)}<Cross2Icon /></button>) : <p className="field-help">{txt("尚未添加标签，也可以先保存。", "No tags yet. You can still save now.")}</p>}</div>
                {draft.category === "movie" ? <fieldset className="type-field"><legend>{txt("放映制式", "Movie formats")}</legend><div className="type-options">{movieFormats.map((format) => <button type="button" key={format} aria-pressed={draft.tags.includes(`format:${format}`)} className={draft.tags.includes(`format:${format}`) ? "type-chip selected" : "type-chip"} onClick={() => toggleDraftTag(`format:${format}`)}>{movieFormatLabel(format)}</button>)}</div></fieldset> : null}
                <p className="field-help">{txt("常用与自定义", "Suggested and custom")}</p>
                <div className="type-options">{tagLibrary.filter((tag) => !tag.startsWith("format:") && (draft.category === "show" || !["tag.concert", "tag.k-pop"].includes(tag)) && (draft.category === "movie" || !["tag.rerelease", "tag.premiere", "tag.4k-restoration"].includes(tag))).map((tag) => <button type="button" key={tag} aria-pressed={draft.tags.includes(tag)} className={draft.tags.includes(tag) ? "type-chip selected" : "type-chip"} onClick={() => toggleDraftTag(tag)}>{tagLabel(tag, locale)}</button>)}</div>
                <div className="tag-input-row"><KeyboardInput aria-label={txt("自定义标签", "Custom tag")} value={draft.tagInput} maxLength={24} onChange={(event) => setDraft((current) => ({ ...current, tagInput: event.target.value }))} onKeyDown={(event) => { if (event.key === "Enter" && !event.nativeEvent.isComposing) { event.preventDefault(); addCustomTag(); } }} onBlur={() => keyboard.hide()} placeholder={txt("例如：音乐剧、深夜食堂", "e.g. Musical, Late-night dining")} /><button type="button" onClick={addCustomTag}><PlusIcon />{txt("添加", "Add")}</button></div>
              </section>

              <fieldset className="type-field">
                <legend>{txt("收进旅册（可选）", "Add to a trip book (optional)")}</legend>
                {draft.originalTripId && <p className="field-help">{txt("更改此处只影响当前选中的旅册，其他旅册中的存根会保留。", "Other book links are preserved.")}</p>}
                <div className="type-options">
                  <button type="button" aria-pressed={!draft.tripId} className={!draft.tripId ? "type-chip selected" : "type-chip"}
                    onClick={() => setDraft(current => ({ ...current, tripId: "" }))}>{txt("暂不收录", "Not now")}</button>
                  {allTrips.map(trip => <button type="button" key={trip.id} aria-pressed={draft.tripId === trip.id}
                    className={draft.tripId === trip.id ? "type-chip selected" : "type-chip"}
                    onClick={() => setDraft(current => ({ ...current, tripId: trip.id }))}>{tripTitle(trip, locale)}</button>)}
                </div>
              </fieldset>
              <section className="attachment-editor">
                <div className="form-section-title"><ImageIcon /><div><strong>{txt("当时的照片", "Memory photos")}</strong><small>{txt("最多 6 张，例如食物、同行的人或街景。", "Up to 6 photos: food, companions or the street outside.")}</small></div></div>
                {draft.attachments.length ? <Carousel ariaLabel={txt("已选照片", "Selected photos")} className="attachment-carousel" contentClassName="attachment-track">{draft.attachments.map((asset) => <figure key={asset.id}><img src={asset.preview} alt={asset.name} draggable={false} /><button type="button" onClick={() => { if (asset.ownsPreview) URL.revokeObjectURL(asset.preview); setDraft((current) => ({ ...current, attachments: current.attachments.filter((item) => item.id !== asset.id) })); }} aria-label={txt("移除照片", "Remove photo")}><Cross2Icon /></button></figure>)}</Carousel> : null}
                <button type="button" className="add-photo-button" onClick={() => attachmentInput.current?.click()} disabled={busy || draft.attachments.length >= 6}><ImageIcon />{txt("添加生活照片", "Add memory photos")}</button>
                <input ref={attachmentInput} className="visually-hidden" type="file" accept="image/*" multiple onChange={(event) => void handleAttachments(event.target.files)} />
              </section>

              <label className="form-field"><span>{txt("想记住的一句话", "A line to remember")}</span><KeyboardTextarea value={draft.note} onChange={(event) => setDraft((current) => ({ ...current, note: event.target.value }))} onBlur={() => keyboard.hide()} placeholder={txt("那天发生了什么？", "What happened that day?")} rows={3} data-testid="note-input" /></label>
            </div>
            {error ? <p className="form-error" role="alert">{error}</p> : null}
            <button className="primary-cta save-button" type="button" onPointerDown={() => keyboard.hide()} onClick={() => void saveDraft()} disabled={busy} data-testid="save-button">{busy ? txt("正在保存…", "Saving…") : draft.editingId ? txt("保存更改", "Save changes") : txt("保存这张存根", "Save this stub")}</button>
          </main>
        </MobileScroll>
      ) : null}

      {page === "detail" && selectedRecord ? (
        <MobileScroll key="detail" className="app-screen stub-scroll">
          <main ref={detailRef} className="subpage detail-page" data-testid="detail-screen">
            <ScreenHeader title={txt("一张存根", "A stub")} onBack={() => fromBook ? navigate("tripBook") : navigateMain(returnTab)} action={<button className="icon-button plain" type="button" onClick={() => setTripPickerOpen(true)} aria-label={txt("存根操作", "Stub actions")}><DotsHorizontalIcon /></button>} />
            <DigitalPass record={{...selectedRecord, tags:[]}} locale={locale} full />
            <div className="detail-tag-row">
              {selectedRecord.tags.map(tag=><button key={tag} type="button" onClick={openDetailTags}>{tagLabel(tag,locale)}</button>)}
              <button type="button" className="tag-add" onClick={openDetailTags}><PlusIcon/>{txt("添加标签","Add tags")}</button>
            </div>
            {recordNote(selectedRecord, locale) && <p className="pass-note">{recordNote(selectedRecord, locale)}</p>}
            {selectedRecord.primaryMediaId && <OriginalPhoto key={selectedRecord.id} src={mediaUrl(selectedRecord.primaryMediaId)} locale={locale} />}
            {selectedRecord.details.kind === "flight" && (selectedRecord.source === "user" || selectedRecord.details.flightNumber) && <details className="flight-more"><summary>{txt("航班信息", "Flight details")}</summary><FlightCard details={selectedRecord.details} locale={locale} /></details>}
            {selectedRecord.attachmentIds.length ? <section className="detail-attachments"><h3>{txt("当时的照片", "Photos from then")}</h3><Carousel ariaLabel={txt("生活照片", "Memory photos")} className="detail-photo-carousel" contentClassName="detail-photo-track">{selectedRecord.attachmentIds.map((id) => <img key={id} src={mediaUrl(id)} alt="" draggable={false} />)}</Carousel></section> : null}
            <div className="detail-actions">{selectedRecord.source === "user" ? <button className="secondary-action" type="button" onClick={() => startEditing(selectedRecord)}><Pencil2Icon />{txt("编辑标签与信息", "Edit tags and details")}</button> : null}<button className="secondary-action" type="button" onClick={() => setTripPickerOpen(true)}><ReaderIcon />{txt("收进旅册", "Add to trip book")}</button>{selectedRecord.source === "user" ? <button className="delete-button" type="button" onClick={() => void removeSelected()}><TrashIcon />{txt("移除这张存根", "Remove this stub")}</button> : null}</div>
          </main>
        </MobileScroll>
      ) : null}

      {page === "tripBook" ? (
        <MobileScroll key="trip-book" className="app-screen stub-scroll">
          <main className="subpage trip-book-page" data-testid="trip-book-screen">
            <ScreenHeader title={txt("一本旅册", "Trip book")} onBack={() => navigateMain("trips")} />
            <section className="trip-book-cover">
              {selectedTrip.id === seedTrip.id && (
                <img className="tokyo-cover" src={tokyoCoverUrl} alt={txt("江之电一日券", "Enoden One-Day Pass")} draggable={false} />
              )}
              <div><small>STUB · TRIP BOOK</small><h1>{tripTitle(selectedTrip, locale)}</h1><p>{locale === "en" && selectedTrip.routeEn ? selectedTrip.routeEn : selectedTrip.route}</p><time>{formatDate(selectedTrip.startDate, locale)}—{formatDate(selectedTrip.endDate, locale)}</time><blockquote>{(locale === "en" && selectedTrip.noteEn ? selectedTrip.noteEn : selectedTrip.note) || txt("把散落在路上的纸片，装订成一次旅行。", "Bind the paper left along the way into one journey.")}</blockquote></div>
            </section>
            {selectedTripRecords.length ? (
              <section className="book-pages">
                {selectedTripRecords.map(({ item, record }) => (
                  <article className="book-page" key={item.id}>
                    <div className="book-day"><span>DAY {String(item.day).padStart(2, "0")}</span><time>{formatDate(record.occurredOn, locale)}</time></div>
                    <button className="book-artifact" type="button" onClick={() => openDetail(record.id, "trips")} style={{ transform: `rotate(${item.rotation}deg) scale(${item.scale})` }}>
                      <DigitalPass record={record} locale={locale} />
                    </button>
                    <div className="book-caption"><small>{item.caption || categoryLabel(record.category, locale)}</small><h2>{recordTitle(record, locale)}</h2><p>{recordNote(record, locale)}</p><button type="button" onClick={() => openDetail(record.id, "trips")}>{txt("查看原存根", "View canonical stub")}<ChevronRightIcon /></button></div>
                  </article>
                ))}
              </section>
            ) : (
              <section className="empty-book"><ReaderIcon /><h2>{txt("这本旅册还没有纸片", "This trip book is still empty")}</h2><p>{txt("打开任意存根，选择“收进旅册”。它仍会保留在首页和存根墙。", "Open any stub and choose “Add to trip book”. It will stay on Home and Wall.")}</p><button type="button" onClick={() => navigateMain("home")}>{txt("去首页挑一张", "Choose from Home")}</button></section>
            )}
          </main>
        </MobileScroll>
      ) : null}

      <BottomSheet open={detailTags !== null} onOpenChange={open=>{
        if (!open && !tagBusy) {setDetailTags(null); setTagName(""); setTagError(""); keyboard.hide();}
      }} title={txt("添加标签","Add tags")}>
        {detailTags && selectedRecord && <div className="tag-editor detail-tag-editor">
          <label className="form-field"><span>{txt("自定义标签","Custom tag")}</span>
            <KeyboardInput value={tagName} maxLength={24} disabled={tagBusy} onBlur={()=>keyboard.hide()}
              onChange={event=>{setTagName(event.target.value); setTagError("");}}
              onKeyDown={event=>{if(event.key==="Enter" && !event.nativeEvent.isComposing) void saveDetailTags();}}/>
          </label>
          <div className="type-options">{tagLibrary.filter(t=>!t.startsWith("format:") && (
            selectedRecord.tags.includes(t) || (
              (selectedRecord.category==="show" || !["tag.concert","tag.k-pop"].includes(t)) &&
              (selectedRecord.category==="movie" || !["tag.rerelease","tag.premiere","tag.4k-restoration"].includes(t))
            ))).map(t=><button type="button" key={t} disabled={tagBusy} aria-pressed={detailTags.includes(t)}
              className={"type-chip"+(detailTags.includes(t)?" selected":"")}
              onClick={()=>setDetailTags(detailTags.includes(t)?detailTags.filter(v=>v!==t):[...detailTags,t])}>
              {tagLabel(t,locale)}</button>)}</div>
          {tagError && <p role="alert" className="tag-error">{tagError}</p>}
          <button type="button" disabled={tagBusy || !db} className="primary-cta" onClick={()=>void saveDetailTags()}>{txt("保存标签","Save tags")}</button>
        </div>}
      </BottomSheet>

      <BottomSheet open={tagManagerOpen} onOpenChange={(open) => { if (!tagBusy) { setTagManagerOpen(open); setTagError(""); setDeletingTag(null); setEditingTag(null); setTagName(""); } }} title={txt("标签管理", "Manage tags")}>
        <div className="tag-manager"><button type="button" className="text-action tag-manager-done" disabled={tagBusy} onClick={() => { setTagManagerOpen(false); setTagName(""); setEditingTag(null); setDeletingTag(null); setTagError(""); }}>{txt("完成", "Done")}<CheckIcon /></button>
          <p className="field-help">{txt("同名标签会自动合并。", "Matching names merge automatically.")}</p>
          <label className="form-field"><span>{editingTag ? txt(`将「${tagLabel(editingTag, locale)}」改名为`, `Rename ${tagLabel(editingTag, locale)} to`) : txt("新标签", "New tag")}</span><KeyboardInput value={tagName} maxLength={24} disabled={tagBusy} placeholder={txt("例如：IMAX重温、音乐剧", "e.g. Musical, Weekend")} onChange={(event) => setTagName(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.nativeEvent.isComposing) void updateTagLibrary(); }} onBlur={() => keyboard.hide()} /></label>
          <div className="tag-manager-actions"><button type="button" className="primary-cta" disabled={tagBusy || !tagName.trim()} onClick={() => void updateTagLibrary()}>{tagBusy ? txt("保存中…", "Saving…") : editingTag ? txt("保存名称", "Save name") : txt("创建标签", "Create tag")}</button>{editingTag ? <button className="text-action" type="button" disabled={tagBusy} onClick={() => { setEditingTag(null); setTagName(""); }}>{txt("取消改名", "Cancel rename")}</button> : null}</div>
          {tagError ? <p role="alert" className="tag-error">{tagError}</p> : null}
          <div className="managed-tags">{tagLibrary.filter((tag) => tag.startsWith("custom:")).map((tag) => <div className="managed-tag" key={tag}><span><strong>#{tagLabel(tag, locale)}</strong><small>{txt(`${userRecords.filter((record) => record.tags.includes(tag)).length} 张个人存根`, `${userRecords.filter((record) => record.tags.includes(tag)).length} personal stubs`)}</small></span><button className="icon-button" type="button" disabled={tagBusy} aria-label={`${txt("重命名", "Rename")} ${tagLabel(tag, locale)}`} onClick={() => { setEditingTag(tag); setTagName(tagLabel(tag, locale)); setDeletingTag(null); setTagError(""); }}><Pencil2Icon /></button><button className="icon-button" type="button" disabled={tagBusy} aria-label={`${txt("删除标签", "Delete tag")} ${tagLabel(tag, locale)}`} onClick={() => setDeletingTag(tag)}><TrashIcon /></button></div>)}</div>
          {deletingTag ? <div className="tag-delete-confirm" role="alert"><p>{txt(`删除「${tagLabel(deletingTag, locale)}」并从 ${userRecords.filter((record) => record.tags.includes(deletingTag)).length} 张个人存根中移除？存根和图片会保留。`, `Remove ${tagLabel(deletingTag, locale)} from your stubs? Stubs and photos will be kept.`)}</p><button type="button" disabled={tagBusy} onClick={() => void updateTagLibrary(true)}>{txt("确认移除标签", "Remove tag")}</button><button type="button" disabled={tagBusy} onClick={() => setDeletingTag(null)}>{txt("取消", "Cancel")}</button></div> : null}
          <p className="field-help">{txt("内置标签", "Built-in tags")}</p><div className="type-options">{tagLibrary.filter((tag) => !tag.startsWith("custom:")).map((tag) => <span className="type-chip" key={tag}>{tagLabel(tag, locale)}</span>)}</div>
        </div>
      </BottomSheet>

      <BottomSheet open={settingsOpen} onOpenChange={setSettingsOpen} title={txt("偏好设置", "Preferences")} description={txt("外观与资料都保存在这个浏览器里。", "Appearance and library stay in this browser.")}>
        <div className="settings-sheet">
          <section className="settings-section">
            <h2>{txt("外观", "Appearance")}</h2>
            <div className="theme-grid">
              {themeOptions.map((option) => (
                <button key={option.id} type="button" aria-pressed={theme === option.id} className={theme === option.id ? "theme-option selected" : "theme-option"} onClick={() => setTheme(option.id)}>
                  {option.icon}<span>{locale === "zh" ? option.zh : option.en}</span>{theme === option.id ? <CheckCircledIcon /> : null}
                </button>
              ))}
            </div>
          </section>
          <section className="settings-section">
            <h2>{txt("整理", "Organize")}</h2><button className="settings-row" type="button" onClick={() => { setSettingsOpen(false); setTagManagerOpen(true); }}><ArchiveIcon /><span><strong>{txt("标签管理", "Manage tags")}</strong><small>{txt("新增、改名、合并与删除", "Create, rename, merge and remove")}</small></span><ChevronRightIcon /></button>
          </section>
          <section className="settings-section">
            <h2>{txt("资料", "Library")}</h2>
            <div className="privacy-card"><LockClosedIcon /><div><strong>{txt("本地保存", "Private by default")}</strong><p>{txt("存根与照片保存在当前浏览器。清除浏览器数据可能丢失收藏；导出的资料索引不包含图片。", "Stubs and photos stay in this browser. Clearing browser data can erase them; the exported index does not include images.")}</p></div></div>
            <button className="settings-row" type="button" onClick={exportArchive}><DownloadIcon /><span><strong>{txt("导出资料索引", "Export archive index")}</strong><small>{txt("JSON，不含图片原件", "JSON, without image binaries")}</small></span><ChevronRightIcon /></button>
          </section>
          <section className="settings-section">
            <PrintSampler locale={locale}/>
          </section>
        </div>
      </BottomSheet>

      <BottomSheet open={filterOpen} onOpenChange={setFilterOpen} title={txt("筛选存根", "Filter stubs")} description={txt("类型和标签可以组合筛选。", "Combine a category with a personal tag.")}>
        <div className="filter-sheet">
          <fieldset className="type-field">
            <legend>{txt("类型", "Category")}</legend>
            <div className="type-options">{(["all", ...categoryIds] as const).map((value) => (
              <button type="button" key={value} aria-pressed={filter === value} className={filter === value ? "type-chip selected" : "type-chip"} onClick={() => setFilter(value)}>
                {value === "all" ? txt("全部", "All") : categoryLabel(value, locale)}
              </button>
            ))}</div>
          </fieldset>
          {homeFlights.filters}
          {homeTags.length > 0 && <fieldset className="type-field">
            <legend>{txt("标签", "Tag")}</legend>
            <div className="type-options">{["all", ...homeTags].map((tag) => (
              <button type="button" key={tag} aria-pressed={tagFilter === tag} className={tagFilter === tag ? "type-chip selected" : "type-chip"} onClick={() => setTagFilter(tag)}>
                {tag === "all" ? txt("全部标签", "All tags") : tagLabel(tag, locale)}
              </button>
            ))}</div>
          </fieldset>}
          <button className="primary-cta filter-apply" type="button" onClick={() => setFilterOpen(false)}>{txt("查看结果", "Show results")}</button>
        </div>
      </BottomSheet>

      <BottomSheet open={tripPickerOpen} onOpenChange={setTripPickerOpen} title={txt("收进旅册", "Add to trip book")}>
        <div className="trip-picker">{allTrips.map((trip) => { const present = selectedRecord ? allTripItems.some((item) => item.tripId === trip.id && item.stubId === selectedRecord.id) : false; return <button type="button" key={trip.id} onClick={() => void addSelectedToTrip(trip.id)}><ReaderIcon /><span><strong>{tripTitle(trip, locale)}</strong><small>{locale === "en" && trip.routeEn ? trip.routeEn : trip.route}</small></span>{present ? <CheckCircledIcon /> : <ChevronRightIcon />}</button>; })}<button type="button" className="trip-picker-new" onClick={() => { setTripPickerOpen(false); setTripCreateOpen(true); }}><PlusIcon />{txt("新建旅册", "New trip book")}</button></div>
      </BottomSheet>

      <BottomSheet open={tripCreateOpen} onOpenChange={setTripCreateOpen} title={txt("新建旅册", "New trip book")} description={txt("一次旅行，一本可以慢慢补完的书。", "One journey, one book you can keep completing.")}>
        <div className="sheet-form"><label className="form-field"><span>{txt("旅册标题", "Title")}</span><KeyboardInput value={newTrip.title} onChange={(event) => setNewTrip((current) => ({ ...current, title: event.target.value }))} onBlur={() => keyboard.hide()} placeholder={txt("例如：京都 · 2026 秋", "e.g. Kyoto · Autumn 2026")} /></label><div className="field-pair"><label className="form-field"><span>{txt("开始", "Start")}</span><KeyboardInput type="date" value={newTrip.startDate} onChange={(event) => setNewTrip((current) => ({ ...current, startDate: event.target.value }))} onBlur={() => keyboard.hide()} /></label><label className="form-field"><span>{txt("结束", "End")}</span><KeyboardInput type="date" value={newTrip.endDate} onChange={(event) => setNewTrip((current) => ({ ...current, endDate: event.target.value }))} onBlur={() => keyboard.hide()} /></label></div><label className="form-field"><span>{txt("路线", "Route")}</span><KeyboardInput value={newTrip.route} onChange={(event) => setNewTrip((current) => ({ ...current, route: event.target.value }))} onBlur={() => keyboard.hide()} placeholder={txt("上海—京都—大阪", "Shanghai—Kyoto—Osaka")} /></label><label className="form-field"><span>{txt("封面一句话", "Cover note")}</span><KeyboardTextarea value={newTrip.note} onChange={(event) => setNewTrip((current) => ({ ...current, note: event.target.value }))} onBlur={() => keyboard.hide()} rows={2} placeholder={txt("想怎样记住这趟旅行？", "How do you want to remember it?")} /></label><button type="button" className="primary-cta" onClick={() => void createTrip()}>{txt("放上书架", "Put on shelf")}</button></div>
      </BottomSheet>


      {toast ? <div className="toast" role="status" data-testid="toast"><CheckIcon width={18} height={18} />{toast}<button type="button" onClick={() => setToast("")} aria-label={txt("关闭提示", "Dismiss")}><Cross2Icon /></button></div> : null}
    </div>
  );
}
