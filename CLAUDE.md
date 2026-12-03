# Comenzi → verificare și picking (Quasar Comex)

Aplicație într-o singură pagină (UI în română): încarci exportul de comenzi (.xlsx); comenzile se sortează alfabetic după canal
și primesc Nr. crt 1, 2, 3… în această ordine (același număr pentru toate produsele unei comenzi). Lista comenzi (fostă „Lista de verificare”, cheie `verif`) are câte un rând pe produs,
în ordinea cerută de utilizator: Canal, Cod fiscal, Id comandă, Nr. crt, Nume client, Cod produs, Cantitate, Denumire produs, Telefon livrare,
Nume companie, Nume delegat (pe telefon, sub 700px: câte un card pe comandă, ca la Picking — Nr., „N produse”, canal, Id, client, telefon, companie/delegat/cod fiscal dacă există, apoi fiecare produs „cantitate × SKU denumire”; comenzile cu 2+ bucăți au tot cardul galben șters); Nr. crt rămâne normal (fără evidențiere, chiar dacă se repetă); comenzile cu 2+ bucăți în total (2+ produse diferite sau un produs cu cantitate 2+; `yel(o)`) au toate rândurile pe fundal galben șters #F8EBC0 (clasa `mp`, și la Facturare și pe cardurile de telefon; verdele „Facturat” și roșul de lipsă au prioritate), fără bară în stânga și fără eticheta „N produse” (scoase la cererea utilizatorului); iar doar cantitățile 2+ au etichetă turcoaz (fără fundal colorat pe rând, ca să nu se confunde cu verdele de la bife) (și la Picking; la printare sunt încadrate). Picking-ul (în meniu „Picking”, fost „Picking pe calupuri”) e pe calupuri de 20 de comenzi (mărimea calupului se schimbă în Setări → Picking, „Comenzi pe calup”), coloane în ordinea: (Cules) Nr. comandă, SKU, Cantitate, Denumire, Rând, Alveolă. Exportul se citește doar în browser.

## Temă
60% #1A1C21 (fundal, meniu) · 30% #ECE6DA (suprafețe: carduri, tabele, câmpuri, cu text închis) · 10% #00D8F2 (doar detalii mici: secțiunea activă,
bare de progres, etichete 2+, R/A, bulina de conectare). Verde/roșu rămân pentru cules/lipsă. Stilul temei e blocul `<style id="tema">` din
`src/pagina.html` (copie în `src/tema.css`), pus după stilul de bază ca să-l suprascrie.

## Lucru în echipă
Unul încarcă exportul → lista devine comună pentru toți. Dacă există deja o listă, încărcarea întreabă:
„Adaugă în continuare” (ex. lista de la prânz: comenzile noi primesc numerele de după ultima, ID-urile deja existente sunt sărite,
sortarea după canal se face doar în lista nouă, iar fiecare listă are calupurile ei) sau „Înlocuiește lista” (de la 1, șterge bifele).
Filtrul „Arată” alege toate listele sau doar una; Excelul și printarea folosesc filtrul.
Printare: la Picking se printează doar calupul deschis (butonul de sus devine „Printează calupul N”, plus buton în subsolul calupului; fără calup deschis: toate). Butonul „Printează” deschide direct fereastra de printare (iframe ascuns, fără descărcare); doar în pagina Claude, unde printarea e blocată, descarcă fișierul .html.
Bife în timp real: „Cules” pe linie (picking; Lista comenzi nu mai are căsuță de bifat, iar meniul arată doar numărul de comenzi), cu numele celui care a bifat („Numele tău”, ținut în localStorage).
Picking pe telefon (sub 700px): în loc de tabel, fiecare linie e un card (Nr. comandă, locația „R2 A14”, „cantitate × SKU” cu cantitatea îngroșată, apoi denumirea), fără căsuță: apăsarea pe card bifează/debifează, apăsarea lungă oriunde pe card deschide editorul de cantitate. Picking: calupurile apar închise (acordeon), se deschid pe rând; liniile sunt ordonate după rând și alveolă. Ținut apăsat pe cantitate (550 ms)
deschide un editor −/+ care permite doar scăderea (0 = lipsă); OK cu cantitate mai mică bifează automat linia și o colorează roșu (verde = cules complet). Administratorii au în subsolul calupului deschis „Bifează tot calupul” / „Debifează tot calupul”. Când toate liniile sunt bifate, „Trimite la facturare” blochează calupul
(„Redeschide calupul” îl deblochează). Secțiunea „Facturare” arată calupurile trimise ca la Picking (închise, se deschid pe rând), coloane: (Facturat) Nr., Canal, Id comandă, Nume client, SKU, Comandat, Cules (cantitatea culeasă mai mică are o etichetă roșie, la fel ca eticheta turcoaz de la 2+, cu cifra neagră), Denumire produs; bifa „Toate” din antetul tabelului bifează/debifează toate comenzile calupului; pe telefon (sub 700px): câte un card pe comandă (Nr., canal, Id, client, telefon, produsele cu „cules N” roșu la cantitate mai mică), apăsarea pe card bifează/debifează „Facturat” (verde), cardul cu lipsă e roșu, iar deasupra cardurilor e bifa „Toate comenzile din calup facturate”; plus Excel.
Consecvență: o comandă contează ca facturată/ambalată (în Ambalare și Dashboard) doar dacă e culeasă complet și calupul ei e trimis la facturare; debifarea unei linii la Picking (sau „Debifează tot calupul”) șterge și bifele Facturat/Trimis ale comenzii; „Redeschide calupul” doar le ascunde până la retrimitere. Secțiunea „Ambalare” arată comenzile bifate „Facturat” (un rând pe comandă: (Trimis) Nr., Id comandă, Nume client (cu telefonul de livrare dedesubt), Produse = cantitate culeasă × SKU, Denumire produse); departamentul de ambalare le bifează „Trimis” după ce le ambalează; selectare totală (doar administratori): butonul „Selectează toate comenzile (trimise)” și bifa „Toate” din capul tabelului. Pe telefon (sub 700px): câte un card pe comandă (Nr., Id, client, telefon sub nume, apoi fiecare produs „cantitate × SKU denumire”), fără căsuță; apăsarea pe card o bifează ca ambalată (verde, „Ambalată”). Pe telefon (sub 860px) meniul din stânga e ascuns: bara de sus are butonul ☰, logo-ul și titlul paginii deschise (copiat din `.ptitle` de `syncTitle`, cu același font Barlow Condensed 800 și aceeași culoare bej, data gri, 26px; ex. „Picking · 28.11.2026”; la Dashboard doar „Dashboard”, fără dată), iar titlul din pagină e ascuns pe telefon; ☰ îl deschide ca sertar peste pagină (sertarul se derulează singur, pagina din spate e blocată cât e deschis; se închide la alegerea unei secțiuni, pe fundal sau cu Esc). Logo-ul Quasar & Co. (mască din `src/logo.png`, injectată de build ca `__LOGO__`) stă sus în meniu și în bara de telefon: bej (#ECE6DA) pe meniul închis, la fel pe tema deschisă și pe cea închisă a browserului (varianta albastră pe disc bej a fost respinsă); e link spre `#dashboard`: click deschide Dashboard și reîncarcă pagina (ca un refresh; refresh-ul obișnuit al browserului rămâne în secțiunea curentă, iar `#dashboard` e scos din adresă după ce e folosit), click cu rotița/Ctrl deschide aplicația pe Dashboard în tab nou. Rândul de cifre din antet a fost scos (cifrele stau doar în Dashboard). Bara de conexiune (stare, Numele tău, email, Ieși din cont) stă doar în secțiunea „Setări”. Setări → „Mărimea textului”: slider 70–150% (pas 5%), butoanele A/A și „Revino la 100%”; e `zoom` CSS pe `<html>` (pagina se reașază, nu se întinde imaginea), ținut per dispozitiv în localStorage `ui_zoom` și aplicat din `<head>` înainte de afișare; înălțimile/lățimile de ecran folosesc `--vh100`/`--vw100` (innerHeight/innerWidth ÷ zoom) în loc de vh/vw; titlul din bara de telefon trece pe două rânduri (data dedesubt, mai mică) doar când nu încape; fereastra „Bucăți multiple” se derulează, cu Da/Nu lipite jos. „Dashboard” (pe ziua aleasă; titlurile cardurilor 17px, semibold): Total comenzi, De pickuit (duce la Picking), De facturat (fost „Pickuite”: aceeași cifră ca „de facturat” din tabul Facturare = comenzile din calupurile trimise, încă nebifate Facturat; duce la Facturare),
Comenzi cu probleme (comenzi cu cel puțin o linie culeasă cu cantitate mai mică, fără numere pe card; roșu dacă sunt; fiecare apăsare duce la următoarea comandă cu probleme: la Facturare, cu calupul ei deschis și comanda evidențiată turcoaz, sau la Picking dacă calupul nu e trimis; înlocuiește mesajul roșu de sub bara de progres), Facturate, De ambalat (facturate, netrimise; duce la Ambalare), Ambalate și trimise, SKU fără locație (PRIMUL card, total din toate listele, la fel în fiecare zi; triunghi galben cu „!” pe tot cardul, în fundal, estompat, sub text, dacă există produse fără locație de peste 7 zile; cardul duce la Locații), Retururi (al doilea card, cifra galbenă #E5A400, la fel în fiecare zi: câte retururi sunt în așteptare, adică fără STATUSUL COM, din total; duce la Retururi), plus bara de progres (fără tabele pe canale/calupuri, la cererea utilizatorului).
Calendar: listele se salvează pe zile (YYYY-MM-DD). Bara de zi (‹ › Azi, Calendar, Șterge) + zona de încărcare apar doar în Lista de verificare (în Dashboard doar navigarea pe zile; celelalte secțiuni arată data în titlu); ziua aleasă se aplică tuturor secțiunilor;
calendarul marchează zilele cu liste (numărul de comenzi). Ștergere („Șterge liste”): o listă anume din zi (bifele ei se golesc, numerele celorlalte rămân), toată ziua sau toate listele din toate zilele (cu a doua confirmare; locațiile rămân).
Date: colecțiile `zi` (doc `m_<zi>` {day,listId,file,at,by,n,parts,rev,bsize,tranches:[{from,to,at,by,file}]} + bucăți `p_<zi>_<i>` {day,listId,rev,orders}
câte 150 de comenzi, citite cu where('day','=='); doc `index` {days:{<zi>:{n,tr}|null}} pentru calendar; fiecare comandă are `t` = indexul listei;
vechiul doc `meta`/`p0..` e mutat automat pe ziua lui), `bife/<listId>` {v:{nr:{n,t}|null}, p:{"nr_sku":{n,t}|null}, q:{"nr_sku":{q,n,t}|null} (cantitate culeasă mai mică), s:{"from-to":{n,t}|null} (calupuri trimise), f:{nr:{n,t}|null} (facturat), a:{nr:{n,t}|null} (ambalat și trimis)}, `locatii/<sku>` {sku,c,a,t,n},
`zi/faraloc` {items:{<sku>:{p,d}|null}, bf} = SKU-urile fără locație văzute în toate listele (completat la încărcare; `bf` = căutarea o singură dată prin zilele vechi);
secțiunea Locații arată „Fără locație în toate listele” (cu ziua listei), iar meniul arată totalul; cardul din Dashboard rămâne pe ziua aleasă.

## Meniu
Ordinea secțiunilor: Acasă, Dashboard, Lista comenzi, Picking, Facturare, Ambalare, FBE, Inventar, Retururi, Locații produse, Setări.
FBE (cheie `fbe`) e deocamdată goală. Inventar (cheie `inv`) are două subsecțiuni comutabile (butoane sus, ultima aleasă ținută în localStorage `inv_sub`): „Inventar produse” (deocamdată goală) și „Inventar ambalaje”.

## Acasă (pagina principală)
Tab `home` („Acasă”, primul în meniu, îl văd toți). Prima pagină la deschiderea aplicației: o sesiune nouă de browser/aplicația de pe ecranul
telefonului (`sessionStorage.deschis`) pornește de la Acasă; refresh-ul rămâne în tabul curent. Sigla (meniu și bara de telefon, `#acasa`) duce la Acasă
și reîncarcă pagina; Dashboard rămâne tab separat. `renderHome()` desenează un SVG în culorile aplicației (fundal #1A1C21, rafturi și podea abia vizibile,
sigla bej cu inel turcoaz și inele care se rotesc): desktop (lățimea zonei ≥ 700px) = cercuri bej cu iconițe închise, așezate egal pe un cerc turtit
în jurul siglei (Dashboard sus, apoi dreapta în sensul acelor / stânga invers), legate de siglă cu linii turcoaz cu puncte care circulă; la hover/focus
linia și cercul se aprind turcoaz (`.hn:hover .hl/.hr`, filtre #hglow). Telefon = sigla sus, Dashboard card lat, apoi carduri bej pe 2 coloane cu
insignă închisă și iconiță turcoaz. Apar toate taburile la toată lumea (ca desenul să arate la fel); cele fără acces (`!canSee`) sunt estompate (gri închis, linie punctată gri, fără punct care circulă) cu un lacăt, iar click/Enter pe ele arată mesajul „Nu ai acces la „X”. Cere acces unui administrator.” (`#hToast`), fără să deschidă tabul; click/Enter pe un cerc/card permis apasă butonul tabului din meniu.
Sigla din centrul desenului (`.hlogo`, și pe telefon) = refresh: rămâne pe Acasă și reîncarcă pagina; la hover inelul ei se îngroașă. Pe desktop (≥ 861px, clasa `body.homed`): fără fundal (doar culoarea temei, strălucirea turcoaz din spatele siglei, orbita punctată și liniile), meniul din stânga e ascuns și se deschide ca sertar din butonul cu 3 linii `#hMenu` (sus-stânga) (clasa `homed` se pune și pe `<html>` încă din `<head>` când pornirea va fi pe Acasă — sesiune nouă, `#acasa`/`#dashboard` sau ultima secțiune = Acasă — iar regulile CSS folosesc `html.homed`; cât e `html.boot`, sertarul n-are animație și celelalte secțiuni sunt ascunse, ca la refresh să nu apară o clipă meniul din stânga), iar zona desenului ocupă tot ecranul, cu sigla fix pe mijlocul ecranului; pe telefon tot fără fundal (doar strălucirea turcoaz); desenul umple exact ecranul sub bara de sus (fără derulare, viewBox 390 × înălțimea disponibilă): sigla max r 92, cardurile max 86 înălțime; pe ecrane mici se micșorează întâi sigla (min r 26), cardurile rămân ≥ 66, textul se micșorează mai puțin decât cardul; se redesenează la orice redimensionare. Pe Acasă pagina nu se derulează deloc: `html.homed` și body au overflow hidden + overscroll-behavior none, iar pe telefon desenul e `position:fixed` sub bara de sus (top `--mbh`, bottom 0) cu `touch-action:none` (fără „arcul” elastic de pe iPhone și fără rotunjiri de pixeli). Textele prea late se strâng (`textLength`) și se redesenează după `document.fonts.ready`. Preview-urile de design au fost făcute în afara repo-ului.

## Scanare la Picking (terminalele Zebra TC25)
A fost testată întâi într-un tab separat „Test picking” (scos după ce a mers; vechile câmpuri `tpp`/`tpq` din `bife` nu mai sunt folosite).
Deschizi un calup la Picking → sus apare doar mesajul ultimei scanări (lipicios, ascuns până la prima scanare); codul se primește într-un câmp
ascuns `pScan` (inputmode none, fără tastatură, refocusat după atingeri/bife) — fără câmp vizibil de căutare/scris cod, la cererea utilizatorului.
DataWedge trimite codul ca tastare + Enter; fără Enter, un cod complet (8 sau 12–14 cifre) se ia singur după 450 ms; dacă niciun câmp de text nu e activ,
tastele rapide sunt prinse la nivel de document. Cod → SKU: EAN-ul liniilor din calup (coloana EAN din export, citită la încărcare în `line.ean`),
apoi baza `zi/ean`, apoi EAN-urile din listele zilei, apoi SKU scris direct. Se bifează (bifa normală `p`, cu `sc:1`, „· scanat” pe card) prima linie
neculeasă cu acel SKU (ordinea rând/alveolă). Cantitate 2+ → fereastra „Bucăți multiple … Confirmi că le-ai pus pe toate?” Da = bifează, Nu = nimic
(Enter de la scaner e ignorat cât e deschisă; Da/Nu lipite jos). Cod necunoscut → poți alege SKU-ul din calup și codul e învățat (src 'scan').
Calup trimis la facturare → mesaj roșu. Mesaj verde/roșu, bip (WebAudio) și vibrație; linia bifată e derulată în centru și clipește.
Terminalele: Android 7.1.2, Chrome 101 (nu se mai actualizează); DataWedge: profil pentru com.android.chrome, Keystroke output + Send ENTER key.

## Coduri EAN
În „Setări” → „Coduri EAN” (doar administratorii; ascuns celorlalți din `applyAccess`, restricție de interfață): import Excel/CSV cu SKU, EAN, Nume/Denumire (CSV citit ca text UTF-8,
`&amp;` → &), căutare, ștergere, „Descarcă codurile”. Date: `zi/ean` {tip:'ean', items:{<ean>:{s,d,src:'imp'|'scan',t,n}|null}}.
Baza inițială: tabelul de 534 de coduri trimis de utilizator (importat din aplicație, nu e în repo); denumirea se salvează întreagă (re-importul actualizează denumirile).

## Inventar ambalaje
Înlocuiește Excelul „Consumabile_2026.xlsx” (35 de produse și 9 inventare, 30.04–11.11.2026, importate o dată din `src/ambalaje.json`,
injectat de build ca `__AMBALAJE__` și scris automat în doc când lipsește). Convenția din Excel: „Intrări” la un inventar = ce a intrat DUPĂ el,
până la următorul; Consum = ultimul inventar în care produsul a fost numărat + intrările de atunci încoace − inventarul de acum
(formulele vechi greșite din Excel nu se mai folosesc). Consumul negativ e roșu (de obicei intrări trecute la alt inventar).
„Stoc acum” = ultimul inventar numărat + intrările de după el (etichetă turcoaz); consumul > 0 are etichetă galbenă (#FFC21A), cel negativ e roșu. Desktop: tabel cu Denumire și SKU fixe la stânga, câte 3 coloane pe inventar
(Inventar, Intrări, Consum), derulat automat la ultimul; telefon: alegi inventarul (ținut în localStorage `amb_sel`, rămâne ales după refresh; la fiecare logare se pornește iar de la ultimul inventar) și completezi pe carduri (denumirea 22px/900 și SKU 18px/800; restul textelor 15–19px; câmpurile „Inventar” și „Intrări”, apoi „Consum” și „Stoc acum” cu etichetele lor). Câmpurile se salvează la fiecare
schimbare (Enter = produsul următor). „Inventar nou” (dată, implicit azi), ✕ pe antet șterge un inventar; „Adaugă produs”, ✎/✕ pe rând
modifică/șterg produsul. „Descarcă Excel”: același format ca vechiul fișier, cu formule corecte pentru consum. „Consum ultim inventar”: Excel cu două coloane, Cod și Cantitate (consumul calculat la ultimul inventar; fără consum 0/necalculat; consumul negativ și produsele fără SKU sunt sărite și numite în mesaj).
Date: `zi/invamb` {tip:'invamb', p:{<pid>:{d,sku,o}|null}, x:{<AAAALLZZ_xxx>:{d:'YYYY-MM-DD', v:{<pid>:{i,e}}, t, n}|null}}.

## Retururi
Secțiunea „Retururi” (cheie de acces `ret`) e centralizatorul de retururi, cu capul de tabel din centralizator_retururi.xlsx:
PLATFORMA, DATA COM, DATA RETUR, NR DE COMANDA, CLIENT, MOTIVUL, STATUSUL COM, OBSERVATII (+ Modifică/Șterge). Formular de adăugare/modificare
(platforma din listă, date cu calendar, motivul cu sugestii din cele folosite, „S-a întors azi” pune data de azi în STATUSUL COM; gol = „în așteptare”),
căutare, filtru pe platformă și status, „Importă din Excel” (caută foaia cu capul de tabel; rândurile identice se sar doar câte există deja) și
„Descarcă Excel” (aceleași coloane, datele ca date Excel dd.mm.yyyy). Platformele se normalizează (eMAG RO/BG/HU, Trendyol RO/BG/GR, Fashion Days RO/BG,
Altex, Pepita HU, Skroutz); datele scrise greșit se corectează automat (`fixRet`, și pentru STATUSUL COM când e doar o dată: an „202”/„226”/„20026”, „0” în plus, cifre lipite, an greșit în viitor sau cu ani în urmă — după cealaltă dată sau data din STATUSUL COM; la import și o dată la încărcare); ce nu se poate deduce rămâne text roșu punctat. Ordinea: cele introduse ultimele sus. Pe telefon (sub 700px): câte un card pe retur, text mare și centrat (platforma, nr. comenzii mare, client, „Comandă … · Retur …”, motivul, statusul sau „în așteptare”, observații, Modifică/Șterge).
Date: `zi/ret_<an>` {tip:'retururi', items:{<id>:{p,dc,dr,nr,c,m,s,o,k,t,n}|null}} (în colecția `zi`, ca să meargă cu regulile Firestore existente),
citite cu where('tip','=='). Datele clienților nu se pun în repo (e public): centralizatorul se importă din aplicație.

## VIES (TVA pentru firme din alte țări)
Țara se deduce din canal: PepitaHU/eMAG HU → HU, eMAG BG/Trendyol BG/Fashion Days BG → BG, Trendyol GR/Skroutz → EL (codul VIES al Greciei);
restul (România) nu se verifică. Codul fiscal se curăță (fără prefix de țară; la HU primele 8 cifre din formatul 12345678-2-25) și se verifică
automat în VIES; rezultatul se salvează în `bife/<listId>.x["<CC><nr>"]` {ok,name,t,n} ca să nu se verifice din nou. Celula Cod fiscal
(Lista de verificare) e verde = plătitor TVA, roșu = neplătitor, gri = se verifică, contur punctat = VIES indisponibil (buton „reîncearcă”).
Browserul întreabă întâi proxy-ul Apps Script din `src/vies.json` {"proxy":"https://script.google.com/macros/s/…/exec"} (cod în
`apps-script/vies-proxy.gs`), apoi VIES direct. În pagina Claude, cererile către alte site-uri sunt blocate, deci verificarea merge doar pe GitHub.

## Fișiere
- `src/pagina.html` — sursa; `src/locatii.json` — lista de bază de locații `[[sku, rand, alveola], ...]` (din locatii_aplicatie_comenzi.xlsx).
- `src/firebase.json` — configurația proiectului Firebase al aplicației (dacă lipsește, pagina de pe GitHub merge doar local).
- `index.html` — generat cu `python3 build.py`; nu-l edita de mână.
- `icons/` (apple-touch-icon 180, icon-192, icon-512, icon-maskable-512, favicon 64: logo bej pe #1A1C21, din logo-ul Quasar & Co.) și
  `manifest.webmanifest` (nume „Quasar&Co.”) — iconița de pe ecranul de pornire al telefonului; se publică și în pagina Claude, alături de index.html.

## Două publicări, aceeași sursă
- Pagina Claude: https://claude.ai/artifact/6BER2wjVDKSPE3H1NgV4kk (capabilități `db` + `downloads`; colecțiile de mai sus la rădăcina db).
- GitHub Pages: https://igl3.github.io/comenzi-picking/ — fără `window.claude`; logare Firebase Auth cu email și parolă (cont nou cere numele,
  care devine displayName și apare la bife; emailul trebuie confirmat; logarea e valabilă doar în ziua respectivă: a doua zi (și la revenirea în aplicație după miezul nopții) contul e deconectat și se cere din nou logarea — `login_day` în localStorage; „Ține minte datele de logare pe acest dispozitiv” (implicit bifat) păstrează emailul în localStorage `login_mail` și cere managerului de parole al browserului să salveze parola (PasswordCredential unde există; Safari/iCloud Keychain prin autocomplete), aplicația nu ține parola). Acces doar pentru emailurile din doc `echipa/membri` {emails:[], admini:[]};
  primul cont confirmat poate crea echipa („Sunt administratorul: creează echipa”). Administratorii văd în „Setări” partea „Echipă”, cu lista conturilor într-un panou care se deschide la „Permisiuni” (coloane: Nume, Adresă de email, Rol, Permisiuni; numele vine din `zi/nume` {tip:'nume', items:{<email cu „,”>:{n,t}}}, scris de fiecare cont la conectare / schimbarea numelui, pentru că membrii nu pot scrie în `echipa/membri`; „încă nu s-a conectat” până atunci; panoul e închis implicit, starea deschis/închis e ținută în localStorage `perm_open`) (bife de acces pe secțiuni pentru fiecare cont: Lista comenzi, Picking, Facturare, Ambalare, FBE, Inventar produse, Inventar ambalaje, Retururi, Locații; salvate în `echipa/membri.acces[<email cu „.” înlocuit de „,”>]` = listă de chei verif/pick/fact/amb/fbe/invp/inva/ret/loc; tabul Inventar apare dacă are invp sau inva, iar în el doar subsecțiunea permisă; vechea cheie `inv` = amândouă; fără listă = acces la toate; Dashboard și Setări le văd toți, administratorii văd tot; e o restricție de interfață, nu de bază de date; adaugă/scot emailuri,
  rol de administrator, mutarea datelor vechi de pe `teams/<cod>` din localStorage). Datele: `firma/quasar/<zi|bife|locatii>/<doc>`.
  Regulile Firestore sunt în `firebase/firestore.rules` (se copiază în consola Firebase → Firestore → Rules).

## La orice modificare
1. Editează `src/pagina.html` (sau actualizează `src/locatii.json`).
2. `python3 build.py`.
3. Republică pagina Claude cu `index.html`.
4. Commit + push pe `main`.
