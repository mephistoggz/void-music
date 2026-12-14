// Reference: Void Mobile Spotify.kt, public embeds only.
function spotifyEmbed(value) {
  const text = String(value).trim()
  const match =
    /^(?:https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?(playlist|album)\/([a-z0-9]{22})(?:[?#].*)?|spotify:(playlist|album):([a-z0-9]{22}))$/i.exec(
      text,
    )
  if (!match) throw Error('Invalid Spotify link')
  return 'https://open.spotify.com/embed/' + (match[1] || match[3]) + '/' + (match[2] || match[4])
}
function readSpotify(html) {
  const raw = html.match(/<script[^>]+id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1]
  const entity = JSON.parse(raw || '{}').props?.pageProps?.state?.data?.entity
  const rows = entity?.trackList
    ?.slice(0, 100)
    .filter((t) => t.title)
    .map((t) => ({ title: t.title, artist: (t.subtitle || '').replaceAll('\u00a0', ' ') }))
  if (!rows?.length) throw Error('Unavailable Spotify playlist')
  return { name: entity.name || entity.title || 'Spotify', rows }
}
async function loadSpotify(value) {
  const res = await fetch(spotifyEmbed(value), { redirect: 'error', signal: AbortSignal.timeout(16000) })
  if (!res.ok) throw Error('Unavailable Spotify playlist')
  return readSpotify(await res.text())
}
module.exports = { spotifyEmbed, readSpotify, loadSpotify }
