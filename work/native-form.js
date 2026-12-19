window.NativeForm = (() => {
  const numbers = new Set(['real','real_or_undefined','positive','nonnegative','integer','natural0','natural1','channel'])
  const labels = new Set(['comment','caption','heading'])
  // UiForm_call accepts space-separated vectors and integer ranges as strings.
  const strings = new Set(['word','sentence','text','formula','colour','stringarray',
    'realvector','positivevector','nonnegativevector','integervector','natural0vector','natural1vector'])
  const choices = new Set(['choice','optionmenu','list'])
  const suffix = /(?:\.\.\.|…)$/

  // Commands with an unrecognized form must never fall through as direct calls.
  function supports(action) {
    if (!action.callback) return true
    if (!action.fields) return !suffix.test(action.title)
    return suffix.test(action.title) && action.fields.every(({type,options}) =>
      numbers.has(type) || labels.has(type) || strings.has(type) || type === 'boolean' ||
      (choices.has(type) && options?.length))
  }

  // Praat substitutes apostrophe-delimited variables even inside quoted strings.
  function quoted(value) {
    return '"' + value.replaceAll('"','""').replaceAll("'",'" + unicode$ (39) + "')
      .replace(/\r\n?|\n/g,'" + newline$ + "') + '"'
  }

  function argument(type,value,declared) {
    if (type === 'boolean') return value ? '1' : '0'
    if (type === 'stringarray' && value) return '{' + value.split(/\r?\n/).map(quoted).join(', ') + '}'
    if (!numbers.has(type)) return quoted(value)
    const text = value.trim()
    // Let Praat evaluate a built-in arithmetic default (e.g. 1.0/sqrt(2)).
    if (type === 'real' && text === declared && text.includes('(') && /^[\w.+*/() -]+$/.test(text)) return text
    if (type === 'real_or_undefined' && text === 'undefined') return text
    if (type === 'channel' && /^(All|Average|Left|Right|Mono|Stereo)$/.test(text)) return quoted(text)
    const n = Number(text)
    if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]?\d+)?$/.test(text) || !Number.isFinite(n))
      throw Error('Enter a number.')
    if (['integer','natural0','natural1','channel'].includes(type) && !Number.isSafeInteger(n))
      throw Error('Enter a whole number.')
    if (['natural0','nonnegative','channel'].includes(type) && n < 0) throw Error('Enter zero or a positive number.')
    if (['natural1','positive'].includes(type) && n <= 0) throw Error('Enter a positive number.')
    return String(n)
  }

  function open(action,chosen,run,doc,fail) {
    const modify = action.callback.startsWith('MODIFY_')
    if (!action.fields && !modify) return run(action.title,false).catch(fail)

    function node(tag,text='') {
      const el = doc.createElement(tag)
      el.textContent = text
      return el
    }
    const title = action.title.replace(suffix,'')
    const dialog = node('dialog'), form = node('form'), fields = node('div')
    dialog.id = 'nativeForm'
    dialog.setAttribute('aria-label',title)
    const selection = chosen.map(o=>o.name).join(', ')
    form.append(node('h2',title),node('div',selection))
    if (modify) form.append(node('strong','This creates a copy of each selected object.'))
    fields.className = 'native-fields'
    const controls = []
    const definitions = action.fields || []
    let pair
    for (const [index,field] of definitions.entries()) {
      const {type,label,options} = field
      if (labels.has(type)) {
        fields.append(node(type === 'heading' ? 'strong' : 'div',label))
        continue
      }
      const paired = label.startsWith('left ') && definitions[index+1]?.label === 'right ' + label.slice(5)
      const caption = node('span',paired ? label.slice(5) : label)
      const input = node(choices.has(type) ? 'select' : ['text','formula','stringarray'].includes(type) ? 'textarea' : 'input')
      const initial = Array.isArray(field.default) ? field.default.join('\n') : (field.default ?? '')
      if (type === 'stringarray') caption.append(node('small','One entry per line'))
      if (type.endsWith('vector')) caption.append(node('small','Separate numbers with spaces'))
      if (options) {
        for (const option of options) {
          const item = node('option',option)
          item.value = option
          item.defaultSelected = option === initial
          input.append(item)
        }
      } else if (type === 'boolean') {
        input.type = 'checkbox'
        input.defaultChecked = initial
      } else {
        // Keep explanations such as "(= auto)" visible, outside the editable number.
        const hint = numbers.has(type) && initial.match(/\s+\(.+\)$/)
        if (hint) caption.append(node('small',hint[0]))
        input.defaultValue = hint ? initial.slice(0,hint.index) : initial
      }
      input.setAttribute('aria-label',label || type)
      // Praat prefixes paired fields with "left " and "right " for layout.
      if (pair) {
        pair.append(input)
        if (caption.lastElementChild) pair.firstChild.append(caption.lastElementChild)
        pair = null
      } else if (paired) {
        pair = node('div')
        pair.className = 'native-pair'
        pair.append(caption,input)
        fields.append(pair)
      } else {
        const row = node('label')
        row.append(caption,input)
        fields.append(row)
      }
      controls.push({type,input,initial})
    }
    const preview = node('code'), bar = node('div'), reset = node('button','Defaults')
    const cancel = node('button','Cancel'), submit = node('button',modify ? 'Create copies' : 'Run')
    bar.className = 'native-buttons'
    reset.type = 'reset'
    reset.hidden = !controls.length
    cancel.type = 'button'
    cancel.onclick = () => dialog.close()
    submit.type = 'submit'
    bar.append(reset,cancel,submit)
    form.append(fields,preview,bar)
    dialog.append(form)
    dialog.onclose = () => dialog.remove()
    function update() {
      let problem
      const args = controls.map(({type,input,initial}) => {
        input.setCustomValidity('')
        try { return argument(type,type === 'boolean' ? input.checked : input.value,initial) }
        catch (e) {
          input.setCustomValidity(e.message)
          problem ||= input.getAttribute('aria-label') + ' — ' + e.message
        }
      })
      const script = problem ? '' : title + (args.length ? ': ' + args.join(', ') : '')
      preview.textContent = problem || script
      return script
    }
    form.oninput = update
    form.onreset = () => queueMicrotask(update)
    form.onsubmit = event => {
      event.preventDefault()
      const script = update()
      if (!form.reportValidity() || !script) return
      dialog.close()
      run(script,modify).catch(fail)
    }
    doc.body.append(dialog)
    update()
    dialog.showModal()
  }
  return {supports,open,argument}
})()
