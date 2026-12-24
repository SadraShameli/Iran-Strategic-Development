#let persian-ordinals = (
  "نخست", "دوم", "سوم", "چهارم", "پنجم", "ششم", "هفتم", "هشتم", "نهم", "دهم",
  "یازدهم", "دوازدهم", "سیزدهم", "چهاردهم", "پانزدهم", "شانزدهم", "هفدهم",
  "هجدهم", "نوزدهم", "بیستم",
)
#let unit-ordinals = ("", "یکم", "دوم", "سوم", "چهارم", "پنجم", "ششم", "هفتم", "هشتم", "نهم")
#let ones = ("", "یک", "دو", "سه", "چهار", "پنج", "شش", "هفت", "هشت", "نه")
#let teens = ("ده", "یازده", "دوازده", "سیزده", "چهارده", "پانزده", "شانزده", "هفده", "هجده", "نوزده")
#let tens = ("", "ده", "بیست", "سی", "چهل", "پنجاه", "شصت", "هفتاد", "هشتاد", "نود")
#let tens-ordinals = (
  "", "دهم", "بیستم", "سی\u{200C}ام", "چهلم", "پنجاهم", "شصتم", "هفتادم", "هشتادم", "نودم",
)
#let hundreds = ("", "صد", "دویست", "سیصد", "چهارصد", "پانصد", "ششصد", "هفتصد", "هشتصد", "نهصد")
#let scales = (
  (1000000000000, "تریلیون"),
  (1000000000, "میلیارد"),
  (1000000, "میلیون"),
  (1000, "هزار"),
)
#let group-joiner = " و "

#let persian-digits(number) = {
  let digits = "۰۱۲۳۴۵۶۷۸۹".clusters()
  str(number).clusters().map(character => {
    if character.match(regex("^[0-9]$")) != none { digits.at(int(character)) } else { character }
  }).join()
}

#let cardinal-below-hundred(number) = {
  if number < 10 {
    ones.at(number)
  } else if number < 20 {
    teens.at(number - 10)
  } else {
    let unit = calc.rem(number, 10)
    let ten = tens.at(calc.quo(number, 10))
    if unit == 0 { ten } else { ten + group-joiner + ones.at(unit) }
  }
}

#let cardinal-below-thousand(number) = {
  let rest = calc.rem(number, 100)
  (hundreds.at(calc.quo(number, 100)), if rest == 0 { "" } else { cardinal-below-hundred(rest) })
    .filter(part => part != "")
    .join(group-joiner)
}

#let cardinal(number) = {
  let groups = ()
  let rest = number
  for (value, word) in scales {
    if rest >= value {
      let count = calc.quo(rest, value)
      rest = calc.rem(rest, value)
      let named = if count == 1 and value == 1000 { word } else { cardinal(count) + " " + word }
      groups.push(named)
    }
  }
  if rest > 0 { groups.push(cardinal-below-thousand(rest)) }
  groups.join(group-joiner)
}

#let ordinal-below-hundred(number, alone) = {
  if number == 1 and not alone {
    unit-ordinals.at(1)
  } else if number <= persian-ordinals.len() {
    persian-ordinals.at(number - 1)
  } else {
    let ten = calc.quo(number, 10)
    let unit = calc.rem(number, 10)
    if unit == 0 { tens-ordinals.at(ten) } else { tens.at(ten) + "\u{200C}و" + unit-ordinals.at(unit) }
  }
}

#let with-ordinal-suffix(phrase) = {
  let words = phrase.split(" ")
  let last = words.pop()
  let ordinal = if last.ends-with("ی") { last + "\u{200C}ام" } else { last + "م" }
  (..words, ordinal).join(" ")
}

#let persian-ordinal(number) = {
  if number == 0 {
    "صفر"
  } else if number < 100 {
    ordinal-below-hundred(number, true)
  } else {
    let rest = calc.rem(number, 100)
    if rest == 0 {
      with-ordinal-suffix(cardinal(number))
    } else {
      cardinal(number - rest) + group-joiner + ordinal-below-hundred(rest, false)
    }
  }
}

#let part-label(number) = "بخش " + persian-ordinal(number)
#let chapter-label(number) = "فصل " + persian-ordinal(number)
