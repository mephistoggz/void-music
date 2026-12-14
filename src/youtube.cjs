// Only expose the operations used by the UI. Tokens stay in the main process.
const valid = (v, video = false) => {
  if (typeof v !== 'string' || !(video ? /^[\w-]{11}$/ : /^[\w-]{1,200}$/).test(v)) throw Error('Invalid ID')
  return v
}
async function youtube(action, data, send) {
  const playlist = () => valid(data.playlist)
  const resource = () => ({ kind: 'youtube#video', videoId: valid(data.video, true) })
  const title = () => {
    if (typeof data.name !== 'string' || !data.name.trim() || data.name.length > 100)
      throw Error('Invalid name')
    return data.name.trim()
  }
  const request = (endpoint, params, method = 'GET', body) =>
    send(endpoint + '?' + new URLSearchParams(params), {
      method,
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
  switch (action) {
    case 'profile': {
      const data = await request('channels', { mine: true, part: 'snippet' })
      const channel = data.items[0]
      if (!channel) throw Error('No channel')
      const { title, customUrl, thumbnails } = channel.snippet
      const avatar = thumbnails?.high?.url || thumbnails?.medium?.url || thumbnails?.default?.url
      return {
        id: channel.id,
        name: title,
        handle: customUrl,
        avatar: /^https:\/\/(?:[a-z0-9-]+\.)+(?:ggpht\.com|googleusercontent\.com|ytimg\.com)\//i.test(avatar)
          ? avatar
          : null,
      }
    }
    case 'create': {
      const result = await request('playlists', { part: 'snippet,status' }, 'POST', {
        snippet: { title: title() },
        status: { privacyStatus: 'private' },
      })
      return { id: result.id, name: result.snippet.title }
    }
    case 'rename': {
      const item = (await request('playlists', { part: 'snippet,localizations', id: playlist() })).items[0]
      if (!item) throw Error('Playlist unavailable')
      const { description, defaultLanguage } = item.snippet
      return request('playlists', { part: 'snippet,localizations' }, 'PUT', {
        id: playlist(),
        snippet: { title: title(), description, defaultLanguage },
        localizations: item.localizations || {},
      })
    }
    case 'delete':
      return request('playlists', { id: playlist() }, 'DELETE')
    case 'rate':
      return request(
        'videos/rate',
        { id: valid(data.video, true), rating: data.like ? 'like' : 'none' },
        'POST',
      )
    case 'add':
      return request('playlistItems', { part: 'snippet' }, 'POST', {
        snippet: { playlistId: playlist(), resourceId: resource() },
      })
    case 'remove':
      return request('playlistItems', { id: valid(data.item) }, 'DELETE')
    case 'move': {
      if (!Number.isInteger(data.position) || data.position < 0) throw Error('Invalid position')
      return request('playlistItems', { part: 'snippet' }, 'PUT', {
        id: valid(data.item),
        snippet: { playlistId: playlist(), resourceId: resource(), position: data.position },
      })
    }
    default:
      throw Error('Unknown request')
  }
}
module.exports = youtube
