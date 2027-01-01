/** Bandcamp's slim player is this tall at every width. */
export const BANDCAMP_SLIM_HEIGHT = 42;

/**
 * Turns Bandcamp's embed code (or the player address inside it) into the slim
 * player's address. A track's numeric id wins over its album's, so a pasted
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
  return `https://bandcamp.com/EmbeddedPlayer/${track ? `track=${track}` : `album=${album}`}/size=small/bgcol=ffffff/linkcol=396f9d/artwork=none/transparent=true/`;
}
