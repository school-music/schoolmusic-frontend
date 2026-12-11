# SchoolMusic — frontend v2

Interfejs React dla radiowęzła z kompaktowym menu bocznym na komputerze i dolnymi zakładkami na telefonie. Karty mają wspólną wysokość, a dłuższe listy i formularze można przewijać wewnątrz karty.

## Uruchomienie

1. Uruchom najnowszy [backend w trybie demonstracyjnym](https://github.com/school-music/schoolmusic-backend#szybki-start-środowisko-demonstracyjne). Domyślny adres API to `http://localhost:8080`. Jeśli aktualizujesz istniejącą bazę, zrób kopię i zastosuj brakujące [migracje backendu](https://github.com/school-music/schoolmusic-backend/tree/main/docs/migrations) w kolejności; migracja `003` jest wymagana do logowania i odświeżania sesji w nowym API.
2. Jeśli backend działa pod innym adresem, zapisz `BACKEND_URL=http://localhost:5170` (lub właściwy adres) w `.env.local` frontendu.
3. W katalogu `frontendv2` uruchom `npm ci`, potem `npm run dev` i otwórz `http://localhost:5174`. Ten port pozwala uruchomić obie wersje obok siebie. Jeśli PowerShell blokuje `npm.ps1`, użyj `npm.cmd` zamiast `npm`.

Vite przekazuje `/api` do backendu również w `npm run preview`. Jeśli serwujesz gotowy `dist/` poza Vite, skonfiguruj przekazywanie `/api` na serwerze hostującym frontend.

Żeby sprawdzić adres serwera, otwórz `/api/auth/capabilities` pod adresem Vite (np. `http://localhost:5174/api/auth/capabilities`). Najnowszy backend zwraca tam JSON bez logowania. Po zmianie `BACKEND_URL` uruchom Vite ponownie.

## Sprawdzenie działania

- Od 768 px **Główna** zawiera aktualny utwór, kolejkę, głosowanie i ulubione. **Szukaj** otwiera nakładkę nad Główną; można ją zamknąć kliknięciem poza oknem, klawiszem Esc lub cofnięciem w przeglądarce.
- Poniżej 768 px dolne menu ma cztery zakładki: **Radio** (aktualny utwór i pięć najwyżej ocenionych propozycji ze statusu radia), **Głosuj** (wyszukiwanie w katalogu, zgłaszanie i głosowanie), **Ulubione** z sortowaniem oraz **Opcje**. W **Opcje → Styl** można włączyć wysoki kontrast niezależnie od motywu PC.
- Bez zalogowania widoczny jest tylko ekran logowania, również przy wejściu bezpośrednio na podstronę. Dane testowe są opisane w README backendu. W otwartej karcie frontend odświeża sesję, jeśli backend zwrócił token odświeżania. Po przeładowaniu strony albo wylogowaniu trzeba zalogować się ponownie; tokeny są przechowywane tylko w pamięci. Motyw jasny lub ciemny działa na komputerze i zapisuje się lokalnie.
- **Utwórz konto** na ekranie logowania korzysta z `/api/auth/register`. Rejestracja lokalna działa, gdy backend ma włączone `Auth__AllowLocalRegistration`; po utworzeniu konta zaloguj się.
- Na stronie **Konto** możesz zmienić hasło konta lokalnego. Po zmianie zaloguj się ponownie. Hasła kont szkolnych zmienia się u szkolnego dostawcy tożsamości.
- Wyszukaj utwór z katalogu, dodaj go do ulubionych lub zgłoś na przerwę. Zgłoszenie może wymagać zatwierdzenia przez moderatora. Na zatwierdzony utwór można oddać lub cofnąć głos, bez głosów przeciw.
- **Projektor** pokazuje aktualny utwór, kolejkę i wyniki głosowania bez menu i bez przycisków akcji. Gdy nic nie gra, nie pokazuje przykładowego utworu. **Statystyki** pokazują publiczne tygodniowe rankingi.

## Panel administratora

Po zalogowaniu na konto z odpowiednią rolą link do panelu pojawia się na końcu menu bocznego na komputerze lub w **Opcjach** na telefonie:

- `mod`: zatwierdzanie zgłoszeń i dodawanie utworów z katalogu do zielonej listy. Zatwierdzenie zgłoszenia automatycznie wpisuje utwór na zieloną listę.
- `admin`: dodatkowo sterowanie odtwarzaczem, edycja harmonogramu oraz wyszukiwanie użytkowników i resetowanie haseł innych kont lokalnych o tej samej lub niższej randze. Przycisk resetu jest dostępny po skonfigurowaniu `Auth__AdminDefaultResetPassword` w backendzie (domyślnie w trybie Development).
- `head_admin`: dodatkowo zmiana ról użytkowników, lista utworów domyślnych i podgląd stanu Spotify Connect. Klucze i inne ustawienia wdrożenia nadal należą do konfiguracji backendu.

Panel ogranicza dostęp do widoków w aplikacji. Backend niezależnie sprawdza token JWT według własnych reguł, które w tej wersji pozwalają roli `mod` korzystać z API odtwarzacza. Konto demonstracyjne `admin` ma rolę `head_admin`, nie `admin`.
