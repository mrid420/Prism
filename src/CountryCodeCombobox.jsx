import { useEffect, useId, useMemo, useRef, useState } from "react"
import { COUNTRY_CODES } from "./countryCallingCodes.js"

function filterCountries(query) {
  const q = query.trim().toLowerCase()
  if (!q) return COUNTRY_CODES

  const startsWithName = []
  const startsWithIso = []
  const other = []

  for (const country of COUNTRY_CODES) {
    const name = country.name.toLowerCase()
    const iso = country.iso.toLowerCase()
    const code = country.code.toLowerCase()
    const codeDigits = code.replace("+", "")

    if (name.startsWith(q)) {
      startsWithName.push(country)
      continue
    }
    if (iso.startsWith(q) || code.startsWith(q) || codeDigits.startsWith(q.replace("+", ""))) {
      startsWithIso.push(country)
      continue
    }
    if (name.includes(q) || country.label.toLowerCase().includes(q)) {
      other.push(country)
    }
  }

  return [...startsWithName, ...startsWithIso, ...other]
}

export default function CountryCodeCombobox({ value, onChange }) {
  const listboxId = useId()
  const rootRef = useRef(null)
  const inputRef = useRef(null)
  const listRef = useRef(null)

  const selected = useMemo(
    () => COUNTRY_CODES.find((item) => item.iso === value) ?? COUNTRY_CODES.find((item) => item.iso === "US"),
    [value],
  )

  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [searching, setSearching] = useState(false)
  const [highlight, setHighlight] = useState(0)

  const options = useMemo(
    () => filterCountries(searching ? query : ""),
    [query, searching],
  )

  useEffect(() => {
    if (!open) return undefined

    function handlePointerDown(event) {
      if (!rootRef.current?.contains(event.target)) {
        setOpen(false)
        setQuery("")
        setSearching(false)
      }
    }

    document.addEventListener("pointerdown", handlePointerDown)
    return () => document.removeEventListener("pointerdown", handlePointerDown)
  }, [open])

  useEffect(() => {
    if (!open || !searching) return
    setHighlight(0)
  }, [query, searching, open])

  useEffect(() => {
    if (!open || !listRef.current) return
    const active = listRef.current.querySelector('[data-active="true"]')
    active?.scrollIntoView({ block: "nearest" })
  }, [highlight, open, options])

  function closeList() {
    setOpen(false)
    setQuery("")
    setSearching(false)
  }

  function selectCountry(country) {
    onChange(country.iso)
    closeList()
    inputRef.current?.blur()
  }

  function handleFocus(event) {
    const selectedIndex = COUNTRY_CODES.findIndex((item) => item.iso === selected?.iso)
    setOpen(true)
    setSearching(false)
    setQuery("")
    setHighlight(selectedIndex >= 0 ? selectedIndex : 0)
    event.target.select()
  }

  function handleChange(event) {
    setOpen(true)
    setSearching(true)
    setQuery(event.target.value)
  }

  function handleKeyDown(event) {
    if (event.key === "ArrowDown") {
      event.preventDefault()
      if (!open) {
        setOpen(true)
        return
      }
      setHighlight((prev) => Math.min(prev + 1, Math.max(options.length - 1, 0)))
      return
    }

    if (event.key === "ArrowUp") {
      event.preventDefault()
      if (!open) {
        setOpen(true)
        return
      }
      setHighlight((prev) => Math.max(prev - 1, 0))
      return
    }

    if (event.key === "Enter") {
      if (!open || options.length === 0) return
      event.preventDefault()
      selectCountry(options[highlight] ?? options[0])
      return
    }

    if (event.key === "Escape") {
      if (!open) return
      event.preventDefault()
      closeList()
    }
  }

  const inputValue = searching ? query : selected?.label ?? ""

  return (
    <div
      className={`guest-contact-country${open ? " guest-contact-country--open" : ""}`}
      ref={rootRef}
    >
      <input
        ref={inputRef}
        className="guest-contact-input guest-contact-phone__code"
        type="text"
        name="countryIso"
        role="combobox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-activedescendant={open && options[highlight] ? `${listboxId}-${options[highlight].iso}` : undefined}
        aria-label="Country code"
        autoComplete="off"
        spellCheck={false}
        placeholder="Search country"
        value={inputValue}
        onFocus={handleFocus}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
      />

      {open ? (
        <ul
          ref={listRef}
          id={listboxId}
          className="guest-contact-country__list"
          role="listbox"
          aria-label="Country codes"
        >
          {options.length === 0 ? (
            <li className="guest-contact-country__empty" role="presentation">
              No countries found
            </li>
          ) : (
            options.map((country, index) => {
              const active = index === highlight
              const isSelected = country.iso === selected?.iso
              return (
                <li
                  key={country.iso}
                  id={`${listboxId}-${country.iso}`}
                  role="option"
                  aria-selected={isSelected}
                  data-active={active ? "true" : "false"}
                  className={`guest-contact-country__option${active ? " is-active" : ""}${
                    isSelected ? " is-selected" : ""
                  }`}
                  onMouseEnter={() => setHighlight(index)}
                  onMouseDown={(event) => {
                    event.preventDefault()
                    selectCountry(country)
                  }}
                >
                  <span className="guest-contact-country__option-name">{country.name}</span>
                  <span className="guest-contact-country__option-code">{country.code}</span>
                </li>
              )
            })
          )}
        </ul>
      ) : null}
    </div>
  )
}
