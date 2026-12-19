// The headless worker can report values, create objects and modify copies.
// Use callback families, not translated menu labels, to limit this surface.
window.NativeRegistry = (() => {
  const families = new Map()
  for (const [group, prefixes] of Object.entries({
    Query: 'QUERY REAL INTEGER STRING BOOLEAN COMPLEX NUMVEC NUMMAT STRVEC INFO LIST',
    Convert: 'CONVERT NEW NEW1 NEWTIMES2',
    Combine: 'COMBINE',
    Modify: 'MODIFY'
  })) for (const prefix of prefixes.split(' ')) families.set(prefix, group)
  const stubbed = /SpeechSynthesizer|SpeechRecognizer|_silero$|_TextGrid_Sound_(align|diarize|transcribe)Interval$/

  function selectionCounts(chosen) {
    const counts = new Map()
    for (const {type} of chosen) counts.set(type, (counts.get(type) || 0) + 1)
    return counts
  }

  // Match praat_actions.cpp. Menu headings require the same classes but
  // their counts do not constrain which child commands are executable.
  function matches(action, counts, total) {
    let matched = 0
    for (const {type, count} of action.requirements) {
      const n = type === 'Data' ? total : counts.get(type)
      if (!n || (action.callback && count && count !== n)) return false
      matched += n
    }
    return matched === total && total > 0
  }

  function filter(groups, query, category = '') {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    const result = []
    for (const {title, actions} of groups) {
      if (category && category !== title) continue
      const hits = actions.filter(action => {
        const text = (title + ' ' + action.title).toLowerCase()
        return words.every(word => text.includes(word))
      })
      if (hits.length) result.push({title, actions: hits})
    }
    return result
  }

  function groups(actions, chosen, query = '') {
    const counts = selectionCounts(chosen), path = [], menus = new Map(), seen = new Set()
    for (const action of actions) {
      const {title, depth, callback} = action
      path.length = Math.min(path.length, depth)
      if (!title || title.startsWith('-') || action.hidden || action.deprecated ||
          !matches(action, counts, chosen.length)) continue
      if (!callback) {
        path[depth] = title.replace(/\s+-$/, '')
        continue
      }
      const family = families.get(callback.split('_', 1)[0])
      if (!family || action.noApi || stubbed.test(callback) || seen.has(title)) continue
      seen.add(title)
      const name = path.filter(Boolean).join(' › ') || family
      if (!menus.has(name)) menus.set(name, {title: name, actions: []})
      menus.get(name).actions.push(action)
    }
    return filter(menus.values(), query)
  }

  function open(actions, chosen, invoke, doc = document) {
    const available = groups(actions, chosen)
    function node(tag, text = '') {
      const el = doc.createElement(tag)
      el.textContent = text
      return el
    }
    const dialog = node('dialog')
    dialog.id = 'nativeRegistry'
    dialog.setAttribute('aria-label', 'Native commands')
    const title = node('h2', 'Native commands')
    const counts = [...selectionCounts(chosen)].map(([type, n]) => n === 1 ? type : n + ' × ' + type)
    const selection = node('div', chosen.length === 1 ? chosen[0].type + ' · ' + chosen[0].name : counts.join(' + '))
    selection.className = 'registry-selection'
    selection.title = chosen.map(o => o.name).join('\n')
    const search = node('input'), category = node('select')
    search.type = 'search'
    search.placeholder = 'Find a command'
    search.setAttribute('aria-label', 'Find a command')
    search.autofocus = true
    category.setAttribute('aria-label', 'Command group')
    const all = node('option', 'All groups')
    all.value = ''
    category.append(all, ...available.map(group => node('option', group.title)))
    const controls = node('div')
    controls.className = 'registry-controls'
    controls.append(search, category)
    const results = node('div'), status = node('span'), close = node('button', 'Cancel')
    results.className = 'registry-results'
    results.setAttribute('role', 'toolbar')
    results.setAttribute('aria-label', 'Matching commands')
    results.setAttribute('aria-orientation', 'vertical')
    status.setAttribute('role', 'status')
    const bar = node('div')
    bar.className = 'registry-bar'
    bar.append(status, node('small', '↑ ↓ to browse · Enter to choose'), close)
    dialog.append(title, selection, controls, results, bar)
    dialog.onclose = () => dialog.remove()
    close.onclick = () => dialog.close()

    let buttons, active
    function render() {
      buttons = []
      active = null
      results.replaceChildren()
      for (const group of filter(available, search.value, category.value)) {
        results.append(node('h3', group.title))
        for (const action of group.actions) {
          const button = node('button', action.title)
          // Keep one Tab stop even when a selection has hundreds of commands.
          button.tabIndex = buttons.length ? -1 : 0
          button.onfocus = () => {
            if (active) active.tabIndex = -1
            active = button
            active.tabIndex = 0
          }
          button.onclick = () => {
            dialog.close()
            invoke(action)
          }
          buttons.push(button)
          results.append(button)
        }
      }
      active = buttons[0]
      status.textContent = buttons.length + (buttons.length === 1 ? ' command' : ' commands')
      if (!buttons.length) results.append(node('p', available.length
        ? 'No matches. Try another search or group.'
        : 'No native commands are available for this selection.'))
      results.scrollTop = 0
    }
    search.oninput = category.onchange = render
    dialog.onkeydown = event => {
      const {target, key} = event
      if (event.isComposing || event.altKey || event.metaKey || event.ctrlKey || target === category) return
      if (key === 'Escape') {
        event.preventDefault()
        dialog.close()
        return
      }
      if (target !== search && !results.contains(target)) return
      if (key === 'Enter' && target === search && buttons.length === 1) {
        event.preventDefault()
        buttons[0].click()
      } else if (target !== search && (key === 'Home' || key === 'End')) {
        event.preventDefault()
        buttons.at(key === 'Home' ? 0 : -1)?.focus()
      } else if (key === 'ArrowDown' || key === 'ArrowUp' || (key === 'Enter' && target === search)) {
        event.preventDefault()
        const i = buttons.indexOf(target)
        const next = key === 'ArrowUp' ? (i < 0 ? buttons.length - 1 : i - 1) : i + 1
        ;(buttons[next] || search).focus()
      }
    }
    render()
    doc.body.append(dialog)
    dialog.showModal()
    return dialog
  }

  return {groups, open}
})()
