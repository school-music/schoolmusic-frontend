# SchoolMusic — frontend

Prosty, niestylizowany interfejs React do sprawdzania API radiowęzła.

## Uruchomienie

1. Uruchom [backend w trybie demonstracyjnym](https://github.com/school-music/schoolmusic-backend#szybki-start-środowisko-demonstracyjne). Domyślny adres API to `http://localhost:8080`.
2. Jeśli backend działa pod innym adresem, zapisz `BACKEND_URL=http://localhost:5170` (lub właściwy adres) w `.env.local` frontendu.
3. Uruchom `npm ci`, potem `npm run dev` i otwórz adres Vite (zwykle `http://localhost:5173`). Jeśli PowerShell blokuje `npm.ps1`, użyj `npm.cmd` zamiast `npm`.

Vite przekazuje `/api` do backendu również w `npm run preview`. Jeśli serwujesz gotowy `dist/` poza Vite, skonfiguruj przekazywanie `/api` na serwerze hostującym frontend.

## Sprawdzenie działania

- **Główna** i **Projektor** pokazują stan radiowęzła z API. Poza odtwarzaniem ekran celowo nie pokazuje przykładowego utworu. Na Głównej wybierz przerwę, aby sprawdzić jej plan odtwarzania i listę do głosowania.
- Wejdź w **Ustawienia** i zaloguj się na jedno z kont demonstracyjnych opisanych w README backendu. Sesja trwa do odświeżenia strony lub wylogowania.
- W **Szukaj** wyszukaj utwór z katalogu, dodaj go do ulubionych i sprawdź, czy pojawił się na Głównej. Możesz też zgłosić utwór na przerwę; zależnie od utworu backend może wymagać zatwierdzenia przez moderatora, zanim będzie można głosować.
- W **Głosowanie** oddaj i cofnij głos na zatwierdzony utwór. Backend udostępnia jeden głos na utwór w danej przerwie, bez głosów przeciw.
- W **Statystyki** sprawdź publiczne tygodniowe rankingi. Jeśli nie było jeszcze odtworzeń, rankingi mogą być puste.
