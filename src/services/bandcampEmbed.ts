/** Side of the square art player as shown on the page, in pixels. */
export const BANDCAMP_ART_SIZE = 96;

/**
 * Turns Bandcamp's embed code (or the player address inside it) into the
 * address of its art-only player: the cover with a play button on it. A track's numeric id wins over its album's, so a pasted
 * track player never opens on the whole album. Ordinary album and track pages
 * carry no id, so they return null.
 */
export function bandcampEmbedUrl(value: string): string | null {
  const address = value.match(/https:\/\/bandcamp\.com\/EmbeddedPlayer\/[^\s"'<>]*/i)?.[0];
  if (!address) return null;
  const id = (kind: 'track' | 'album') => address.match(new RegExp(`/${kind}=(\\d+)(?=[/?#]|$)`, 'i'))?.[1];
  const track = id('track');
  const album = id('album');
  if (!track && !album) return null;
  return `https://bandcamp.com/EmbeddedPlayer/${track ? `track=${track}` : `album=${album}`}/size=large/bgcol=ffffff/linkcol=396f9d/minimal=true/transparent=true/`;
}
