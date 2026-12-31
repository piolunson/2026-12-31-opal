# Opał

Przelicznik drewna opałowego. Zamienia metr przestrzenny, kubik lity, kilogramy i worki na masę, energię i koszt sezonu grzania.

Działa w przeglądarce, bez konta i bez serwera. Ostatnie ustawienia i porównanie ofert zostają w `localStorage`.

**Wersja live:** https://piolunson.github.io/2026-12-31-opal/

## Jak używać

1. Wybierz gatunek i wilgotność z miernika (udział wody w masie).
2. Wpisz ilość i jednostkę tak, jak podaje sprzedawca: mp ułożony, luzem, m³ lity, kilogramy albo worek.
3. Ustaw długość polan. Krótsze, równo ułożone szczapy mają wyższy współczynnik wypełnienia.
4. Opcjonalnie wpisz cenę tej ilości. Zobaczysz złotówki za metr i za kilowatogodzinę w pokoju.
5. Podaj, jak palisz w sezonie: średnia moc, godziny, dni i sprawność pieca.
6. Dodaj kilka ofert, żeby porównać cenę ciepła, nie samą cenę „metra”.

## Co jest liczone

Wartości są orientacyjne (tabele gęstości drewna sezonowanego przy 15% wilgotności, bez kory).

- Gęstość przy wilgotności `w`: `ρ = ρ15 × 0,85 / (1 − w/100)`. Bez poprawki na skurcz.
- Wartość opałowa użytkowa: `q = q₀ × (1 − w/100) − 2,443 × (w/100)` w MJ/kg. `q₀` to 18,5 MJ/kg dla liściastych i 19,2 MJ/kg dla iglastych.
- Metr ułożony: domyślnie 0,70 (25 cm), 0,65 (33 cm) albo 0,60 (50 cm) metra litego na 1 mp.
- Luzem: 0,40 m³ litego na 1 mp rzucony.
- Worek 40 l ≈ 0,020 m³ litego, worek 60 l ≈ 0,030 m³.
- Ciepło w pokoju: energia chemiczna × sprawność pieca.
- Sezon: moc × godziny × dni.

Przykład: 1 mp buka, polana 33 cm, 20% wilgotności to około 0,65 m³ litego, około 500 kg i około 2000 kWh w drewnie. Przy sprawności 75% do pokoju wchodzi około 1500 kWh.

## API

Brak. Nic nie jest pobierane z sieci.

## Pliki

- `index.html` — treść
- `style.css` — wygląd, jasny i ciemny według `prefers-color-scheme`
- `script.js` — obliczenia

## Licencja

MIT. Szczegóły w pliku [LICENSE](LICENSE).
