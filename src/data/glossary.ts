import type {GlossaryRecord} from '../types';
/** Defaults remain editable in Settings; an explicitly empty list disables linking. */
export const DEFAULT_GLOSSARY:GlossaryRecord[]=[
 {id:'scores',destination:'tag/tag-score',aliases:['jianpu','简谱','musical scores','photocopied scores']},
 {id:'sight-reading',destination:'entry/sight-reading',aliases:['视奏 sight reading','sight reading','视奏']},
 {id:'copying',destination:'tag/tag-copy',aliases:['photocopying','overprinting','linmo','临摹']},
 {id:'book-club',destination:'entry/part-time-book-club',aliases:['Part Time Book Club']},
 {id:'on-paper',destination:'entry/onpaper',aliases:['| | on paper','|| on paper']},
 {id:'working-notes',destination:'tag/tag-working-notes',aliases:['working notes']},
 {id:'archives',destination:'tag/tag-archives',aliases:['working documents','archives']},
 {id:'art-books',destination:'tag/tag-books',aliases:['art books']},
 {id:'libraries',destination:'tag/tag-libraries',aliases:['libraries']},
];
