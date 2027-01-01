export type EntryType =
  | 'work'
  | 'project'
  | 'publication'
  | 'note';

export type EntryStatus = 'published' | 'draft';

// ---------------- Canonical Tag Definition ----------------
export interface Tag {
  id: string; // Stable canonical tag ID, e.g. "transcription", "score"
  label: string; // Display label
  description?: string; // Optional short definition or scope note
  linkedNoteId?: string; // Optional linked note entry ID
  createdAt?: string;
  updatedAt?: string;
}

export interface EntryImage {
  crop?: { ratio: number; zoom: number; x: number; y: number } | null;
  id: string;
  url: string;
  caption?: string;
  alt?: string;
  credit?: string;
  storagePath?: string;
}

// ---------------- Content Block Definitions ----------------
export type ContentBlockType = 'text' | 'html' | 'website' | 'image_gallery' | 'document_reader' | 'video' | 'bandcamp';

export interface WebsiteBlock {
  id: string;
  type: 'website';
  url: string;
  title?: string;
  caption?: string;
  height?: number;
  clickToLoad?: boolean;
}

export interface HtmlBlock {
  id: string;
  type: 'html';
  content: string;
}

export interface TextBlock {
  id: string;
  type: 'text';
  content: string; // Markdown / text with [[wikilinks]]
}

export interface ImageGalleryBlock {
  id: string;
  type: 'image_gallery';
  title?: string;
  images: EntryImage[];
  layout?: 'stacked' | 'grid' | 'grid-3' | 'carousel';
  autoPlay?: boolean;
  intervalSeconds?: number;
  showOutline?: boolean;
  equalImageHeights?: boolean;
}

export type DocumentSourceType = 'pdf' | 'page_images';
export type PageImageType = 'individual_pages' | 'already_composed_spreads';

export interface DocumentPage {
  id: string;
  url: string;
  pageNumber: number;
  caption?: string;
  storagePath?: string;
}

export interface DocumentReaderBlock {
  id: string;
  type: 'document_reader';
  title: string;
  sourceType: DocumentSourceType;
  // For PDF:
  pdfUrl?: string;
  pdfStoragePath?: string;
  pdfFileName?: string;
  pdfFileSize?: string;
  // For page images:
  pageType?: PageImageType; // 'individual_pages' | 'already_composed_spreads'
  pages?: DocumentPage[];
  // Original uploaded file available for download:
  originalFileUrl?: string;
  originalFileName?: string;
  description?: string;
  displayMode?: 'inline' | 'download_only';
  // File download toggle:
  allowDownload?: boolean; // Toggled on/off in the editor depending on uploaded files
}

export type VideoProvider = 'youtube' | 'vimeo' | 'google_drive';

export interface VideoBlock {
  aspectRatio?: string; // Source width:height, e.g. 1920:1080 or 4:3.
  id: string;
  type: 'video';
  provider: VideoProvider;
  originalUrl: string;
  embedUrl: string;
  title?: string;
  caption?: string;
  credit?: string;
}

export interface BandcampBlock {
  id: string;
  type: 'bandcamp';
  /** Bandcamp's embed code, or the player address inside it. */
  embed: string;
  /** Shown above the player. */
  label?: string;
  /** The track's name, for search and screen readers; the player shows it itself. */
  title?: string;
}

export type ContentBlock =
  | WebsiteBlock
  | HtmlBlock
  | TextBlock
  | ImageGalleryBlock
  | DocumentReaderBlock
  | VideoBlock
  | BandcampBlock;

export type CreditRole =
  | 'publisher'
  | 'collaborator'
  | 'editor'
  | 'designer'
  | 'translator'
  | 'printer'
  | 'commissioner'
  | 'custom'
  | string;

export interface EntryCredit {
  id: string;
  role: CreditRole;
  customRole?: string;
  name: string;
  link?: string;
}

export interface PresentationRecord {
  action?: 'launched' | 'commissioned' | 'shown' | 'screened' | 'developed' | 'presented';
  attribution?: 'curated' | 'programmed' | 'organised';
  id: string;
  title: string;
  venue: string;
  location: string;
  date: string;
  curator?: string;
  link?: string;
  note?: string;
}

// ---------------- Entry Model ----------------
export interface AnnotationAnchor {
  blockId: string;
  exact: string;
  prefix: string;
  suffix: string;
  start: number;
}

export type NoteAnnotation = {
  id: string;
  date: string; // Calendar date, YYYY-MM-DD, independent of entry.updatedAt.
  text: string;
  images: EntryImage[];
} & ({ placement: 'margin'; anchor: AnnotationAnchor } | { placement: 'addition'; anchor?: never });

export interface Entry {
  id: string; // Same as slug; older identifiers remain available as aliases
  aliases?: string[];
  slug: string; // URL slug, stable across title edits
  title: string;
  titleZh?: string;
  titleZhLang?: 'zh-Hans' | 'zh-Hant';
  type: EntryType;
  date?: string; // Optional year or date e.g. "2023", "2021–ongoing", "c. 2022 [placeholder]"
  datePlaceholder?: boolean;
  shortDescription: string; // Clear short description used across index, cards, and previews
  fullText?: string; // Legacy body text; only entries without blocks still use it
  medium?: string;
  dimensions?: string;
  credits?: EntryCredit[]; // Repeatable credits: publisher, collaborator, editor, designer, translator, printer, commissioner, custom
  presentationHistory?: PresentationRecord[]; // Repeatable provenance / exhibition / programme records
  images?: EntryImage[]; // Ordered list of images
  blocks?: ContentBlock[]; // Ordered sequence of content blocks
  annotations?: NoteAnnotation[];
  tagIds: string[]; // Stable canonical tag IDs
  subjects: string[]; // Thematic tag labels for search and display
  associatedProjectIds?: string[]; // Stable IDs of associated project entries
  connectionThumbnail?: { imageId: string; crop: { zoom: number; x: number; y: number } };
  relatedEntryIds: string[]; // Explicit relationships pointing to entry IDs
  collections?: string[]; // Optional/deprecated collections
  status: EntryStatus; // 'published' | 'draft'
  publishAt?: string; // ISO time; a Published entry stays hidden from visitors until then
  createdAt: string; // ISO timestamp
  updatedAt: string; // ISO timestamp
  isDevelopingWork?: boolean; // When true, clearly marked as developing study / working fragment
  unlisted?: boolean; // Published but left out of the index, subject pages, search and shuffle; reachable by link and connections
  notesForArtist?: string; // Browser draft and backup only; excluded from GitHub publishes
  // Helper for SS category if present
  ssCategory?: 'overview' | 'book' | 'library' | 'person' | 'conversation' | 'programme';
}

export type TypographyCombo = 'a' | 'c';

export interface NavItemConfig {
  id: string; // 'index' | 'about' | 'wander'
  label: string;
  labelZh?: string;
  view: ViewMode;
  visible: boolean;
}

export interface AboutContent {
  /** Artist name in Latin script, e.g. "Hong Shu-ying". */
  name?: string;
  nameZh?: string;
  /** Year of birth, e.g. "1997" (search-engine data only). */
  born?: string;
  /** The sentence after the name in the About heading. */
  tagline?: string;
  biography: string;
  shortBiography?: string;
  introImage?: EntryImage;
  /** Google Doc or PDF link for the CV. */
  cvUrl?: string;
  /** Background columns; each item is separated by a blank line. */
  highlights?: { id: string; title: string; text: string }[];
  /** Statement (numbered points) and any further sections. */
  sections: { id: string; title: string; text: string; role?: 'biography' | 'statement' | 'content'; items: { id: string; title: string; text: string }[] }[];
  /** Older saves: replaced by name/nameZh/born, tagline and the links list. */
  title?: string;
  artistName?: string;
  contactTitle?: string;
  contactText?: string;
}

/** Contact and social links, shown in the site footer. */
export interface FooterContent {
  links: { id: string; label: string; url: string }[];
  /** Older saves only. */
  artistName?: string;
  description?: string;
}

export interface IndexContent {
  title: string;
  description: string;
}

export type FontRole = 'body' | 'title' | 'label' | 'chinese' | 'chineseTitle';
export type FontSettings = Record<FontRole, string>;

export interface GlossaryRecord {
  id:string;
  destination:string; // entry/{slug} or tag/{id}
  aliases:string[];
  suppressedPages?:string[]; // about or entry/{slug}
}

export interface SiteSettings {
  glossary?:GlossaryRecord[];
  fonts?: FontSettings;
  index?: IndexContent;
  about?: AboutContent;
  footer?: FooterContent;
  showWander: boolean;
  typography: TypographyCombo;
  navOrder?: NavItemConfig[];
  updatedAt: string;
  updatedBy?: string;
}

export interface BacklinkInfo {
  id: string;
  slug: string;
  title: string;
  titleZh?: string;
  titleZhLang?: 'zh-Hans' | 'zh-Hant';
  type: EntryType;
  contextExcerpt?: string;
}

export type ViewMode = 'index' | 'about' | 'entry' | 'tag' | 'editor' | 'wander';


