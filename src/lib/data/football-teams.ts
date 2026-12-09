import type { Crest, CrestPattern, FootballTeam, League } from "../types";
import { LEAGUES } from "./leagues";
import teamLogos from "./team-logos.json";

const FOOTBALL_LOGOS = (teamLogos as { football: Record<string, string> }).football ?? {};

type TeamSeed = [name: string, abbr: string, color: string, strength: number];

const S = (raw: string): TeamSeed => {
  const [name, abbr, color, strength] = raw.split("|");
  return [name, abbr, color || "", Number(strength || 70)];
};

const RAW_SEEDS: Record<string, string[]> = {
  "premier-league": [
    "Liverpool|LIV|C8102E|91", "Manchester City|MCI|6CABDD|90", "Arsenal|ARS|EF0107|88",
    "Chelsea|CHE|034694|86", "Tottenham|TOT|132257|84", "Newcastle United|NEW|241F20|83",
    "Aston Villa|AVL|95BFE5|82", "Manchester United|MUN|DA291C|82", "Brighton|BHA|0057B8|80",
    "Crystal Palace|CRY|1B458F|79", "Nottingham Forest|NFO|DD0000|79", "Brentford|BRE|E30613|78",
    "Fulham|FUL|CC0000|77", "Bournemouth|BOU|DA291C|77", "West Ham|WHU|7A263A|76",
    "Everton|EVE|003399|75", "Wolves|WOL|FDB913|75", "Leeds United|LEE|FFCD00|74",
    "Sunderland|SUN|EB172B|73", "Burnley|BUR|6C1D45|72",
  ],
  "la-liga": [
    "Real Madrid|RMA|FEBE10|93", "Barcelona|BAR|A50044|92", "Atlético Madrid|ATM|CB3524|87",
    "Athletic Club|ATH|EE2523|82", "Villarreal|VIL|FFE667|81", "Real Betis|BET|0BB363|80",
    "Real Sociedad|RSO|0067B1|79", "Sevilla|SEV|D71920|78", "Valencia|VAL|F8B800|77",
    "Celta Vigo|CEL|8AC3EE|76", "Girona|GIR|CD2534|76", "Osasuna|OSA|D91A21|74",
    "Getafe|GET|005999|73", "Mallorca|MLL|E20613|73", "Rayo Vallecano|RAY|E53027|72",
    "Espanyol|ESP|007FC8|72", "Alavés|ALA|0761AF|71", "Elche|ELC|05642C|70",
    "Levante|LEV|B4053F|69", "Real Oviedo|OVI|0033A0|68",
  ],
  "serie-a": [
    "Inter|INT|0068A8|91", "Napoli|NAP|12A0D7|88", "Milan|MIL|FB090B|86",
    "Juventus|JUV|111111|85", "Atalanta|ATA|1E71B8|84", "Roma|ROM|8E1F2F|83",
    "Lazio|LAZ|87D8F7|80", "Fiorentina|FIO|482E92|79", "Bologna|BOL|1A2F48|78",
    "Torino|TOR|8A1E03|75", "Genoa|GEN|A21C25|74", "Udinese|UDI|111111|73",
    "Como|COM|0B3D91|73", "Cagliari|CAG|B1001C|71", "Lecce|LEC|FFD400|70",
    "Parma|PAR|FFD100|70", "Sassuolo|SAS|00A752|69", "Pisa|PIS|003A70|68",
    "Verona|VER|FFDE00|68", "Cremonese|CRE|C8102E|67",
  ],
  bundesliga: [
    "Bayern München|FCB|DC052D|92", "Bayer Leverkusen|B04|E32221|86", "Borussia Dortmund|BVB|FDE100|85",
    "RB Leipzig|RBL|DD0741|83", "Eintracht Frankfurt|SGE|E1000F|80", "VfB Stuttgart|VFB|E32219|79",
    "SC Freiburg|SCF|111111|77", "Union Berlin|FCU|EB1923|75", "Werder Bremen|SVW|1D9053|74",
    "Mainz 05|M05|C3141E|74", "Borussia M'gladbach|BMG|111111|73", "Wolfsburg|WOB|65B32E|73",
    "Augsburg|FCA|BA3733|72", "Hoffenheim|TSG|1C63B7|72", "Hamburger SV|HSV|0A3F86|71",
    "1. FC Köln|KOE|ED1C24|70", "St. Pauli|STP|6B3F23|70", "Heidenheim|HDH|E30613|69",
  ],
  "ligue-1": [
    "Paris Saint-Germain|PSG|004170|94", "Marseille|OM|2FAEE0|84", "Monaco|ASM|E51B22|83",
    "Lille|LOSC|E01E13|80", "Lyon|OL|DA0812|80", "Nice|NIC|C8102E|78", "Lens|RCL|FFD100|78",
    "Rennes|REN|E13327|77", "Strasbourg|STR|009FE3|75", "Nantes|NAN|FCD405|74",
    "Brest|SB29|E30613|74", "Toulouse|TFC|5B2C83|73", "Auxerre|AJA|0055A4|71",
    "Lorient|FCL|F58220|70", "Angers|SCO|111111|69", "Le Havre|HAC|0B4EA2|69",
    "Metz|MET|7A0B2D|67", "Paris FC|PFC|0B2C5C|66",
  ],
  "ligue-2": [
    "Saint-Étienne|ASSE|008040|68", "Reims|REI|E30613|67", "Bordeaux|BOR|122F67|66",
    "Montpellier|MTP|F58220|66", "Amiens|ASC|111111|63", "Guingamp|EAG|E30613|63",
    "Bastia|SCB|0057A8|62", "Caen|SMC|0057A8|62",
  ],
  eredivisie: [
    "PSV|PSV|ED1C24|84", "Ajax|AJA|D2122E|83", "Feyenoord|FEY|E30613|81",
    "AZ Alkmaar|AZ|DA291C|77", "Twente|TWE|E30613|75", "Utrecht|UTR|E30613|73",
    "Sparta Rotterdam|SPA|C8102E|70", "Heerenveen|HEE|1E4E9C|70", "NEC Nijmegen|NEC|E30613|70",
    "Go Ahead Eagles|GAE|E30613|69", "Groningen|GRO|00A94F|68", "Fortuna Sittard|FOR|FFD700|67",
  ],
  "liga-portugal": [
    "Sporting CP|SCP|008040|86", "Benfica|SLB|E30613|86", "Porto|POR|003DA5|85",
    "Braga|SCB|E30613|79", "Vitória SC|VSC|FFFFFF|73", "Famalicão|FAM|0B3D91|71",
    "Gil Vicente|GIL|E30613|69", "Moreirense|MOR|00A651|69", "Santa Clara|SCL|E30613|68",
    "Rio Ave|RIO|008040|67", "Estoril|EST|FFD700|67", "Casa Pia|CAS|111111|66",
  ],
  championship: [
    "Sheffield United|SHU|E30613|70", "Norwich City|NOR|FFD700|69", "West Brom|WBA|122F67|68",
    "Middlesbrough|MID|E30613|68", "Coventry City|COV|6CAEE0|67", "Bristol City|BRC|E30613|66",
    "Watford|WAT|FFD700|65", "Swansea|SWA|111111|64", "Millwall|MIL|122F67|64",
    "Preston|PRE|FFFFFF|63",
  ],
  "laliga-2": [
    "Las Palmas|LPA|FFD700|66", "Deportivo La Coruña|DEP|0057A8|65", "Racing Santander|RSA|008040|64",
    "Real Zaragoza|ZAR|FFFFFF|64", "Sporting Gijón|SPG|E30613|63", "Almería|ALM|E30613|63",
    "Granada|GRA|E30613|62", "Cádiz|CAD|FFD700|62",
  ],
  "serie-b": [
    "Palermo|PAL|F58220|66", "Sampdoria|SAM|0057A8|65", "Empoli|EMP|0057A8|64",
    "Spezia|SPE|FFFFFF|63", "Bari|BAR|E30613|63", "Brescia|BRE|0057A8|62",
    "Modena|MOD|FFD700|61", "Reggiana|REG|E30613|60",
  ],
  "bundesliga-2": [
    "Schalke 04|S04|0057A8|68", "Hertha BSC|HER|0057A8|66", "Fortuna Düsseldorf|F95|E30613|65",
    "Hannover 96|H96|E30613|65", "Nürnberg|FCN|7A0B2D|64", "Kaiserslautern|FCK|E30613|63",
    "Karlsruher SC|KSC|0057A8|62", "Paderborn|SCP|0057A8|61",
  ],
  "belgian-pro-league": [
    "Club Brugge|CLB|0057A8|80", "Union SG|USG|FFD700|78", "Anderlecht|AND|6C2E8F|77",
    "Genk|GNK|0057A8|76", "Gent|GNT|0057A8|74", "Antwerp|ANT|E30613|74",
    "Standard Liège|STL|E30613|72", "Cercle Brugge|CER|008040|70",
  ],
  "scottish-premiership": [
    "Celtic|CEL|008040|82", "Rangers|RAN|0057A8|81", "Hearts|HEA|7A0B2D|74",
    "Hibernian|HIB|008040|72", "Aberdeen|ABE|E30613|72", "Dundee United|DUU|F58220|68",
    "Motherwell|MOT|FFD700|67", "St Mirren|STM|111111|66",
  ],
  "greek-super-league": [
    "Olympiacos|OLY|E30613|80", "PAOK|PAOK|111111|78", "AEK Athens|AEK|FFD700|78",
    "Panathinaikos|PAO|008040|77", "Aris|ARI|FFD700|73", "OFI|OFI|111111|68",
    "Levadiakos|LEV|008040|65", "Volos|VOL|0057A8|64",
  ],
  "austrian-bundesliga": [
    "Salzburg|RBS|E30613|80", "Sturm Graz|STU|111111|76", "Rapid Wien|RAP|008040|75",
    "LASK|LAS|111111|73", "Austria Wien|AUS|7A0B2D|71", "Wolfsberg|WAC|111111|68",
    "Hartberg|HAR|0057A8|66", "Ried|RIE|008040|64",
  ],
  "swiss-super-league": [
    "Basel|BAS|E30613|78", "Young Boys|YB|FFD700|77", "Zürich|ZUR|0057A8|74",
    "Servette|SER|7A0B2D|73", "Lugano|LUG|111111|72", "St. Gallen|STG|008040|71",
    "Luzern|LUZ|0057A8|68", "Sion|SIO|E30613|67",
  ],
  "danish-superliga": [
    "Copenhagen|FCK|FFFFFF|78", "Midtjylland|FCM|111111|76", "Brøndby|BRO|FFD700|73",
    "Nordsjælland|FCN|E30613|72", "AGF|AGF|FFFFFF|69", "Randers|RFC|0057A8|67",
  ],
  eliteserien: [
    "Bodø/Glimt|BOD|FFD700|80", "Molde|MOL|0057A8|75", "Brann|BRA|E30613|73",
    "Rosenborg|RBK|FFFFFF|72", "Viking|VIK|0057A8|71", "Lillestrøm|LSK|FFD700|67",
  ],
  allsvenskan: [
    "Malmö FF|MFF|6CAEE0|78", "AIK|AIK|111111|74", "Djurgården|DIF|0057A8|74",
    "Hammarby|HAM|008040|73", "IFK Göteborg|IFK|0057A8|70", "Norrköping|NOR|0057A8|67",
  ],
  ekstraklasa: [
    "Legia Warsaw|LEG|008040|75", "Lech Poznań|LPO|0057A8|75", "Raków|RAK|E30613|73",
    "Jagiellonia|JAG|FFD700|72", "Górnik Zabrze|GOR|0057A8|69", "Wisła Kraków|WIS|E30613|68",
  ],
  "czech-first-league": [
    "Slavia Praha|SLA|E30613|77", "Sparta Praha|SPA|7A0B2D|77", "Viktoria Plzeň|PLZ|E30613|74",
    "Baník Ostrava|BAN|0057A8|70", "Slovan Liberec|LIB|0057A8|67", "Sigma Olomouc|SIG|0057A8|66",
  ],
  "ukrainian-premier-league": [
    "Shakhtar|SHK|F58220|78", "Dynamo Kyiv|DYN|FFFFFF|77", "Dnipro-1|DNI|0057A8|71",
    "Zorya|ZOR|111111|68", "Polissya|POL|008040|67", "Oleksandriya|OLE|FFD700|65",
  ],
  "russian-premier-league": [
    "Zenit|ZEN|0057A8|79", "CSKA Moscow|CSK|E30613|76", "Spartak Moscow|SPA|E30613|75",
    "Krasnodar|KRA|008040|74", "Lokomotiv|LOK|E30613|73", "Rostov|ROS|FFD700|70",
  ],
  "croatian-hnl": [
    "Dinamo Zagreb|DIN|0057A8|77", "Hajduk Split|HAJ|FFFFFF|74", "Rijeka|RIJ|FFFFFF|73",
    "Osijek|OSI|0057A8|69",
  ],
  "serbian-superliga": [
    "Red Star|CZV|E30613|77", "Partizan|PAR|111111|75", "Vojvodina|VOJ|E30613|69",
    "Čukarički|CUK|111111|66",
  ],
  "romanian-liga-1": [
    "FCSB|FCS|E30613|75", "CFR Cluj|CFR|7A0B2D|73", "Rapid București|RAP|7A0B2D|72",
    "Universitatea Craiova|UCR|0057A8|71",
  ],
  "hungarian-nb1": [
    "Ferencváros|FTC|008040|75", "Puskás Akadémia|PUS|0057A8|70", "Debrecen|DEB|E30613|68",
    "Győr|GYO|008040|66",
  ],
  "bulgarian-first-league": [
    "Ludogorets|LUD|008040|73", "Levski Sofia|LEV|0057A8|69", "CSKA Sofia|CSK|E30613|68",
    "Botev Plovdiv|BOT|FFD700|65",
  ],
  "israeli-premier-league": [
    "Maccabi Tel Aviv|MTA|FFD700|73", "Maccabi Haifa|MHA|008040|72",
    "Hapoel Beer Sheva|HBS|E30613|70", "Beitar Jerusalem|BEI|FFD700|67",
  ],
  "cyprus-first-division": [
    "Pafos|PAF|0057A8|70", "APOEL|APO|FFD700|70", "Omonia|OMO|008040|69",
    "AEK Larnaca|AEK|FFD700|68",
  ],
  brasileirao: [
    "Flamengo|FLA|E30613|89", "Palmeiras|PAL|006437|88", "Botafogo|BOT|111111|85",
    "São Paulo|SAO|E30613|82", "Corinthians|COR|111111|82", "Fluminense|FLU|7A0B2D|81",
    "Cruzeiro|CRU|0057A8|81", "Internacional|INT|E30613|80", "Grêmio|GRE|0B8FD6|80",
    "Atlético Mineiro|CAM|111111|80", "Bahia|BAH|0057A8|78", "Vasco da Gama|VAS|111111|77",
    "Santos|SAN|FFFFFF|76", "Fortaleza|FOR|0033A0|76", "Bragantino|BGT|E30613|75",
    "Athletico-PR|CAP|E30613|75", "Ceará|CEA|111111|73", "Mirassol|MIR|FFD700|72",
    "Vitória|VIT|E30613|71", "Juventude|JUV|008040|70",
  ],
  "brasileirao-b": [
    "Coritiba|CFC|008040|67", "Goiás|GOI|008040|67", "Avaí|AVA|0057A8|65",
    "Criciúma|CRI|FFD700|64", "Chapecoense|CHA|008040|64", "Novorizontino|NOV|FFD700|63",
    "Paysandu|PAY|0057A8|62", "Remo|REM|0057A8|61",
  ],
  "argentina-primera": [
    "River Plate|RIV|E30613|85", "Boca Juniors|BOC|003DA5|84", "Racing Club|RAC|6CAEE0|80",
    "Independiente|IND|E30613|79", "Vélez Sarsfield|VEL|FFFFFF|78", "Estudiantes|EST|E30613|77",
    "Talleres|TAL|0057A8|77", "San Lorenzo|SLO|003DA5|76", "Rosario Central|ROS|003DA5|76",
    "Newell's Old Boys|NOB|E30613|75", "Lanús|LAN|7A0B2D|74", "Argentinos Juniors|AAA|E30613|73",
    "Huracán|HUR|FFFFFF|73", "Godoy Cruz|GOD|003DA5|72", "Belgrano|BEL|6CAEE0|71",
    "Banfield|BAN|008040|71",
  ],
  mls: [
    "Inter Miami|MIA|F7B5CD|86", "LAFC|LAFC|111111|83", "LA Galaxy|LAG|00245D|80",
    "Seattle Sounders|SEA|5D9732|80", "Columbus Crew|CLB|FFF200|79", "Philadelphia Union|PHI|071B2C|78",
    "Atlanta United|ATL|80000A|78", "New York City FC|NYC|6CABDD|77", "FC Cincinnati|CIN|F05323|76",
    "New York Red Bulls|RBNY|E30613|76", "Portland Timbers|POR|00482B|75", "Orlando City|ORL|612B9B|75",
    "Nashville SC|NSH|ECE83A|74", "Austin FC|ATX|00B140|74", "Toronto FC|TOR|E30613|73",
    "Chicago Fire|CHI|0B3D91|72",
  ],
  "liga-mx": [
    "América|AME|FFD700|84", "Monterrey|MTY|003DA5|82", "Tigres|TIG|FFD700|81",
    "Guadalajara|CHI|E30613|80", "Cruz Azul|CAZ|0057A8|80", "Pumas|PUM|003DA5|77",
    "Toluca|TOL|E30613|77", "León|LEO|008040|76", "Pachuca|PAC|0057A8|76",
    "Santos Laguna|SAN|008040|73", "Atlas|ATL|E30613|73", "Tijuana|TIJ|111111|73",
    "Necaxa|NEC|E30613|71", "Puebla|PUE|003DA5|69", "Querétaro|QRO|111111|68",
    "Mazatlán|MAZ|6C2E8F|67",
  ],
  "saudi-pro-league": [
    "Al Hilal|HIL|0057A8|86", "Al Nassr|NAS|FFD700|84", "Al Ittihad|ITT|FFD700|83",
    "Al Ahli|AHL|008040|81", "Al Shabab|SHB|FFFFFF|76", "Al Ettifaq|ETT|008040|73",
    "Al Taawoun|TAA|FFD700|72", "Damac|DAM|0057A8|70", "Al Fateh|FAT|008040|69",
    "Al Khaleej|KHA|FFD700|68",
  ],
  "super-lig": [
    "Galatasaray|GAL|FDB912|85", "Fenerbahçe|FEN|FFED00|85", "Beşiktaş|BJK|111111|82",
    "Trabzonspor|TRA|7A0B2D|79", "Başakşehir|BAS|F58220|75", "Samsunspor|SAM|E30613|74",
    "Antalyaspor|ANT|E30613|72", "Konyaspor|KON|008040|72", "Göztepe|GOZ|FFD700|71",
    "Alanyaspor|ALA|F58220|71", "Kasımpaşa|KAS|0057A8|70", "Kayserispor|KAY|FFD700|70",
    "Rizespor|RIZ|0057A8|69", "Gaziantep|GFK|111111|68",
  ],
  "j1-league": [
    "Kawasaki Frontale|KAW|6CAEE0|74", "Yokohama F. Marinos|YFM|0057A8|73", "Urawa Reds|URA|E30613|73",
    "Kashima Antlers|KAS|E30613|72", "Vissel Kobe|VIS|7A0B2D|72", "Gamba Osaka|GAM|0057A8|69",
  ],
  "k-league-1": [
    "Ulsan HD|ULS|0057A8|73", "Jeonbuk Motors|JEO|008040|72", "FC Seoul|SEO|E30613|69",
    "Pohang Steelers|POH|E30613|67",
  ],
  "chinese-super-league": [
    "Shanghai Port|SHP|E30613|70", "Shanghai Shenhua|SHS|0057A8|69", "Beijing Guoan|BJG|008040|67",
    "Shandong Taishan|SDT|F58220|66",
  ],
  "uae-pro-league": [
    "Al Ain|AIN|7A0B2D|70", "Shabab Al Ahli|SAH|E30613|69", "Al Wasl|WAS|FFD700|68",
    "Al Jazira|JAZ|0057A8|67",
  ],
  "qatar-stars-league": [
    "Al Sadd|SAD|111111|71", "Al Duhail|DUH|E30613|70", "Al Rayyan|RAY|E30613|67",
    "Al Gharafa|GHA|FFD700|66",
  ],
  "a-league": [
    "Melbourne City|MCY|6CAEE0|71", "Melbourne Victory|MVC|0057A8|70", "Sydney FC|SYD|6CAEE0|70",
    "Western Sydney|WSW|E30613|68", "Adelaide United|ADL|E30613|67",
  ],
  "indian-super-league": [
    "Mohun Bagan|MBG|008040|66", "Mumbai City|MUM|0057A8|65", "Bengaluru FC|BFC|0057A8|64",
    "Kerala Blasters|KER|FFD700|63",
  ],
  "thai-league": [
    "Buriram United|BUR|0057A8|70", "BG Pathum|BGP|0057A8|66", "Muangthong|MUA|E30613|65",
    "Bangkok United|BKU|111111|64",
  ],
  "v-league": [
    "Hanoi FC|HAN|7A0B2D|64", "Viettel|VTL|E30613|63", "HAGL|HAG|0057A8|61",
    "Thanh Hoa|THA|FFD700|60",
  ],
  "liga-1-indonesia": [
    "Persib Bandung|PSB|0057A8|62", "Persija Jakarta|PSJ|F58220|62", "Bali United|BLU|7A0B2D|61",
    "Arema|ARE|0057A8|59",
  ],
  "malaysia-super-league": [
    "Johor Darul|JDT|0057A8|66", "Selangor|SEL|E30613|61", "Sabah|SAB|E30613|60",
    "Kedah|KED|008040|59",
  ],
  "uzbek-super-league": [
    "Pakhtakor|PAK|0057A8|66", "Nasaf|NAS|008040|64", "Bunyodkor|BUN|0057A8|63",
    "AGMK|AGM|F58220|61",
  ],
  "iran-pro-league": [
    "Persepolis|PER|E30613|69", "Esteghlal|EST|0057A8|68", "Sepahan|SEP|FFD700|67",
    "Tractor|TRA|E30613|66",
  ],
  "egyptian-premier-league": [
    "Al Ahly|AHL|E30613|74", "Zamalek|ZAM|FFFFFF|72", "Pyramids|PYR|0057A8|70",
    "Ismaily|ISM|FFD700|66",
  ],
  "botola-pro": [
    "Raja Casablanca|RAJ|008040|70", "Wydad|WYD|E30613|70", "AS FAR|FAR|E30613|67",
    "Berkane|BER|F58220|66",
  ],
  "south-africa-psl": [
    "Mamelodi Sundowns|SUN|FFD700|71", "Orlando Pirates|ORL|111111|68",
    "Kaizer Chiefs|KAI|FFD700|66", "Stellenbosch|STE|7A0B2D|65",
  ],
  "tunisia-ligue-1": [
    "Espérance|EST|E30613|69", "Étoile du Sahel|ESS|E30613|67", "Club Africain|CA|E30613|65",
    "Sfaxien|CSF|111111|64",
  ],
  "algeria-ligue-1": [
    "CR Belouizdad|CRB|E30613|66", "MC Alger|MCA|008040|65", "USM Alger|USM|E30613|64",
    "JS Kabylie|JSK|FFD700|63",
  ],
  "uruguay-primera": [
    "Peñarol|PEN|FFD700|73", "Nacional|NAC|0057A8|72", "Defensor Sporting|DEF|7A0B2D|66",
    "Liverpool FC|LIV|0057A8|65",
  ],
  "chile-primera": [
    "Colo-Colo|COL|FFFFFF|72", "Universidad de Chile|UCH|0057A8|71",
    "Universidad Católica|UCA|0057A8|70", "Palestino|PAL|008040|66",
  ],
  "colombia-primera-a": [
    "Atlético Nacional|NAC|008040|71", "Millonarios|MIL|0057A8|70",
    "América de Cali|AME|E30613|68", "Junior|JUN|E30613|68",
  ],
  "peru-liga-1": [
    "Universitario|UNI|7A0B2D|68", "Alianza Lima|ALI|0057A8|68",
    "Sporting Cristal|CRI|6CAEE0|67", "Melgar|MEL|E30613|64",
  ],
  "ecuador-ligapro": [
    "Independiente del Valle|IDV|111111|70", "LDU Quito|LDU|FFFFFF|69",
    "Barcelona SC|BSC|FFD700|67", "Emelec|EME|0057A8|66",
  ],
  "paraguay-primera": [
    "Olimpia|OLI|FFFFFF|69", "Cerro Porteño|CER|E30613|68", "Libertad|LIB|111111|67",
    "Guaraní|GUA|FFD700|65",
  ],
  "bolivia-primera": [
    "Bolívar|BOL|6CAEE0|66", "The Strongest|STR|FFD700|65", "Always Ready|ALR|E30613|64",
    "Blooming|BLO|6CAEE0|62",
  ],
  "venezuela-primera": [
    "Caracas|CAR|E30613|64", "Deportivo Táchira|TAC|FFD700|63", "Carabobo|CBA|E30613|62",
    "Metropolitanos|MET|7A0B2D|61",
  ],
  "costa-rica-primera": [
    "Saprissa|SAP|7A0B2D|66", "Alajuelense|ALA|E30613|65", "Herediano|HER|E30613|64",
    "Cartaginés|CAR|0057A8|62",
  ],
  "honduras-liga": [
    "Olimpia|OLI|FFFFFF|64", "Motagua|MOT|0057A8|63", "Real España|RES|FFD700|61",
    "Marathón|MAR|008040|61",
  ],
  "guatemala-liga": [
    "Comunicaciones|COM|FFFFFF|62", "Municipal|MUN|E30613|61", "Antigua|ANT|FFD700|60",
    "Xelajú|XEL|008040|59",
  ],
  "jamaica-premier": [
    "Cavalier|CAV|008040|58", "Arnett Gardens|ARN|FFD700|57", "Mount Pleasant|MTP|0057A8|56",
    "Harbour View|HAR|E30613|55",
  ],
};

const PATTERNS: CrestPattern[] = ["solid", "stripes", "sash", "hoops", "halves", "chevron"];

function hashCode(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function luminance(hex: string): number {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return 0.5;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function buildCrest(
  initials: string,
  primary: string,
  secondary: string | undefined,
  seed: string,
  kind: Crest["kind"] = "club",
): Crest {
  const secondaryColor = secondary ?? (luminance(primary) > 0.62 ? "#111318" : "#FFFFFF");
  return {
    kind,
    initials: initials.slice(0, 3).toUpperCase(),
    primary: primary.startsWith("#") ? primary : `#${primary}`,
    secondary: secondaryColor.startsWith("#") ? secondaryColor : `#${secondaryColor}`,
    pattern: PATTERNS[hashCode(seed) % PATTERNS.length],
    accent: "#F59E0B",
  };
}

/** Cidades por país para ligas sem seed manual (nomes plausíveis e determinísticos). */
const CITY_POOL: Record<string, string[]> = {
  França: ["Rouen", "Nancy", "Dijon", "Orléans", "Troyes", "Pau", "Grenoble", "Ajaccio"],
  Inglaterra: ["Hull", "Derby", "Blackburn", "QPR", "Stoke", "Cardiff", "Huddersfield", "Rotherham"],
  Espanha: ["Huesca", "Mirandés", "Leganés", "Eibar", "Tenerife", "Burgos", "Albacete", "Andorra"],
  Itália: ["Frosinone", "Catanzaro", "Cesena", "Juve Stabia", "Mantova", "Südtirol", "Cosenza", "Salernitana"],
  Alemanha: ["Darmstadt", "Elversberg", "Fürth", "Magdeburg", "Bochum", "Dresden", "Bielefeld", "Ulm"],
  Brasil: ["América-MG", "Operário", "Novo Hamburgo", "ABC", "Botafogo-SP", "Ferroviária", "CRB", "CSA"],
  Portugal: ["Arouca", "Nacional", "Farense", "AVS", "Tondela", "Penafiel", "Leixões", "Torreense"],
  Turquia: ["Bodrum", "Eyüpspor", "Karşıyaka", "Boluspor", "Erzurumspor", "Manisa", "Sakaryaspor", "Ümraniyespor"],
  Bélgica: ["Mechelen", "Westerlo", "Charleroi", "OH Leuven", "Dender", "Beerschot", "STVV", "Eupen"],
  Holanda: ["NAC Breda", "PEC Zwolle", "Heracles", "RKC Waalwijk", "Almere City", "Telstar", "VVV Venlo", "Emmen"],
  Grécia: ["Kifisia", "Panserraikos", "Asteras", "Atromitos", "Panetolikos", "Kallithea", "Larissa", "Iraklis"],
  Áustria: ["Blau-Weiß Linz", "Altach", "Austria Klagenfurt", "Grazer AK", "Sturm II", "First Vienna", "Amstetten", "Leoben"],
  Suíça: ["Yverdon", "Winterthur", "Lausanne", "Grasshopper", "Thun", "Aarau", "Neuchâtel", "Schaffhausen"],
  Dinamarca: ["Viborg", "Silkeborg", "Vejle", "Sønderjyske", "Lyngby", "Fredericia", "Horsens", "Koge"],
  Noruega: ["Sarpsborg", "Strømsgodset", "Odd", "HamKam", "Tromsø", "Kristiansund", "Sandefjord", "Haugesund"],
  Suécia: ["Elfsborg", "Häcken", "Mjällby", "Sirius", "Degerfors", "Öster", "Värnamo", "GAIS"],
  Polônia: ["Pogoń", "Motor Lublin", "Cracovia", "Zagłębie", "Radomiak", "Piast", "Widzew", "Korona"],
  "Tchéquia": ["Mladá Boleslav", "Teplice", "Hradec Králové", "Jablonec", "Karviná", "Bohemians", "Dukla", "Pardubice"],
  Ucrânia: ["Kryvbas", "Vorskla", "Kolos", "Veres", "LNZ", "Obolon", "Metalist", "Chornomorets"],
  Rússia: ["Dynamo Moscow", "Rubin", "Akhmat", "Krylia Sovetov", "Baltika", "Orenburg", "Fakel", "Nizhny Novgorod"],
  Croácia: ["Varaždin", "Istra 1961", "Slaven Belupo", "Gorica", "Lokomotiva", "Šibenik", "Rudeš", "Vukovar"],
  Sérvia: ["Radnički", "Spartak Subotica", "Napredak", "Mladost", "Železničar", "IMT", "Jedinstvo", "Novi Pazar"],
  Romênia: ["Dinamo București", "Sepsi", "UTA Arad", "Petrolul", "Oțelul", "Hermannstadt", "Botoșani", "Unirea"],
  Hungria: ["Újpest", "Zalaegerszeg", "Paks", "Kecskemét", "MTK", "Fehérvár", "Kisvárda", "Nyíregyháza"],
  Bulgária: ["CSKA 1948", "Arda", "Cherno More", "Beroe", "Slavia Sofia", "Hebar", "Septemvri", "Krumovgrad"],
  Israel: ["Maccabi Netanya", "Hapoel Haifa", "Bnei Sakhnin", "Ashdod", "Maccabi Petah Tikva", "Ironi Kiryat", "Hapoel Hadera", "Tiberias"],
  Chipre: ["Aris Limassol", "Anorthosis", "Apollon", "Nea Salamis", "Ethnikos", "Omonia Aradippou", "Karmiotissa", "ENP"],
  Japão: ["Cerezo Osaka", "Sanfrecce", "Nagoya Grampus", "FC Tokyo", "Avispa Fukuoka", "Shimizu", "Kyoto Sanga", "Albirex"],
  "Coreia do Sul": ["Gangwon", "Suwon FC", "Daejeon", "Gwangju", "Jeju", "Daegu", "Incheon", "Gimcheon"],
  China: ["Chengdu Rongcheng", "Tianjin Jinmen", "Zhejiang FC", "Wuhan Three Towns", "Henan", "Changchun", "Meizhou", "Qingdao"],
  "Emirados Árabes": ["Al Nasr", "Al Wahda", "Sharjah", "Baniyas", "Khor Fakkan", "Ajman", "Ittihad Kalba", "Dibba"],
  Catar: ["Al Arabi", "Umm Salal", "Al Wakrah", "Al Shamal", "Al Ahli Doha", "Qatar SC", "Al Markhiya", "Al Shahania"],
  Austrália: ["Central Coast", "Macarthur", "Wellington", "Brisbane Roar", "Perth Glory", "Newcastle Jets"],
  Índia: ["FC Goa", "Odisha FC", "Chennaiyin", "Jamshedpur", "NorthEast United", "Punjab FC"],
  Tailândia: ["Bangkok Glass", "Ratchaburi", "Chiangrai United", "Nakhon Pathom", "Port FC", "Sukhothai"],
  Vietnã: ["Becamex", "Nam Dinh", "Hai Phong", "Song Lam Nghe An", "Da Nang", "Quang Nam"],
  Indonésia: ["PSM Makassar", "Borneo FC", "Madura United", "PSS Sleman", "Persebaya", "Dewa United"],
  Malásia: ["Terengganu", "Kuala Lumpur", "Perak", "PDRM", "Negeri Sembilan", "Penang"],
  Uzbequistão: ["Andijon", "Sogdiana", "Neftchi", "Qizilqum", "Surkhon", "Buxoro"],
  Egito: ["Ceramica Cleopatra", "Al Masry", "Smouha", "National Bank", "Enppi", "Al Ittihad Alexandria"],
  Marrocos: ["FUS Rabat", "Maghreb de Fès", "Olympic Safi", "Hassania Agadir", "Difaa El Jadidi", "Chabab Mohammédia"],
  "África do Sul": ["Mamelodi Sundowns", "SuperSport United", "Sekhukhune", "Golden Arrows", "Chippa United", "Polokwane City"],
  Tunísia: ["US Monastir", "CS Sfaxien", "Étoile du Sahel", "CA Bizertin", "US Ben Guerdane", "AS Soliman"],
  Argélia: ["Paradou AC", "JS Saoura", "MC Oran", "ASO Chlef", "USM Khenchela", "NC Magra"],
  Uruguai: ["Danubio", "Boston River", "Cerro Largo", "Plaza Colonia", "River Plate", "Racing Montevideo"],
  Chile: ["Cobresal", "Huachipato", "Ñublense", "Audax Italiano", "O'Higgins", "Coquimbo Unido"],
  Colômbia: ["Deportes Tolima", "Santa Fe", "Once Caldas", "Deportivo Pereira", "Bucaramanga", "Alianza"],
  Peru: ["Cienciano", "Cusco FC", "Sport Boys", "UTC", "ADT", "Deportivo Garcilaso"],
  Equador: ["Aucas", "El Nacional", "Delfín", "Macará", "Orense", "Universidad Católica"],
  Paraguai: ["Nacional Asunción", "Sportivo Luqueño", "Guaraní", "Sol de América", "Ameliano", "Tacuary"],
  Bolívia: ["Jorge Wilstermann", "Oriente Petrolero", "Nacional Potosí", "Real Santa Cruz", "Guabirá", "Universitario de Vinto"],
  Venezuela: ["Academia Puerto Cabello", "Deportivo La Guaira", "Estudiantes de Mérida", "Portuguesa", "Rayo Zuliano", "UCV"],
  "Costa Rica": ["Puntarenas", "Sporting San José", "San Carlos", "Santos de Guápiles", "Municipal Liberia", "Guanacasteca"],
  Honduras: ["Real Sociedad", "Victoria", "Génesis", "Vida", "Olancho", "Lobos UPNFM"],
  Guatemala: ["Guastatoya", "Cobán Imperial", "Mixco", "Malacateco", "Zacapa", "Achuapa"],
  Jamaica: ["Waterhouse", "Dunbeholden", "Portmore United", "Tivoli Gardens", "Humble Lions", "Vere United"],
  Europa: ["Athletic Club", "Sporting CP", "Feyenoord", "Real Sociedad", "Eintracht", "Villarreal"],
  "América do Sul": ["Independiente", "Fluminense", "Peñarol", "Colo-Colo", "Bolívar", "Olimpia"],
  Ásia: ["Al Ain", "Sepahan", "Buriram", "Kawasaki", "Ulsan", "Melbourne City"],
  África: ["Al Ahly", "Raja", "Mamelodi", "Espérance", "Zamalek", "Pyramids"],
  "América do Norte": ["LAFC", "Monterrey", "Saprissa", "Olimpia", "Inter Miami", "Tigres"],
};

const CUP_IDS = new Set([
  "champions-league",
  "europa-league",
  "conference-league",
  "copa-libertadores",
  "copa-sudamericana",
  "afc-champions-league",
  "caf-champions-league",
  "concacaf-champions-cup",
]);

function fallbackTeams(league: League): TeamSeed[] {
  const cities = CITY_POOL[league.country] ?? ["Atlético Central", "Unión Nacional", "Sporting Real", "Deportivo Norte", "Racing Sul", "Club Oriente", "Internacional", "Sportivo"];
  const palette = ["#C8102E", "#0057A8", "#008040", "#FFD700", "#7A0B2D", "#F58220", "#6C2E8F", "#111111", "#00A3E0", "#0B7A3B", "#EF4444", "#1B458F"];
  return cities.slice(0, 10).map((city, index) => {
    const h = hashCode(`${league.id}:${city}`);
    const abbr = city
      .split(/\s+/)
      .map((part) => part[0])
      .join("")
      .slice(0, 3)
      .toUpperCase();
    return [city, abbr || city.slice(0, 3).toUpperCase(), palette[h % palette.length], 58 + (h % 18)] as TeamSeed;
  });
}

function toTeam(league: League, seed: TeamSeed, index: number): FootballTeam {
  const [name, abbr, color, strength] = seed;
  const primary = color || ["#C8102E", "#0057A8", "#008040", "#FFD700", "#6C2E8F", "#F58220"][hashCode(name) % 6];
  const h = hashCode(`${league.id}:${name}`);
  const attack = Math.min(99, strength + ((h % 9) - 4));
  const defense = Math.min(99, strength + (((h >> 3) % 11) - 5));
  const slug = slugify(name);
  const id = `${league.id}__${slug}`;
  return {
    id,
    leagueId: league.id,
    name,
    shortName: name.length > 14 ? `${name.split(" ")[0]}` : name,
    abbr: abbr.slice(0, 3).toUpperCase(),
    city: name.split(" ")[0],
    country: league.country,
    stadium: `${name.split(" ")[0]} Arena`,
    crest: { ...buildCrest(abbr, primary, undefined, `${league.id}:${name}`), logoUrl: FOOTBALL_LOGOS[id] },
    strength,
    attack,
    defense,
  };
}

const TEAMS: FootballTeam[] = [];

for (const league of LEAGUES) {
  if (CUP_IDS.has(league.id)) continue;
  const raw = RAW_SEEDS[league.id];
  const seeds = raw ? raw.map(S) : fallbackTeams(league);
  seeds.forEach((seed, index) => TEAMS.push(toTeam(league, seed, index)));
}

// Ordena por força dentro da liga (útil para standings e geração de fixtures).
TEAMS.sort((a, b) => b.strength - a.strength);

export const FOOTBALL_TEAMS = TEAMS;
export const TEAM_MAP = new Map(TEAMS.map((t) => [t.id, t]));

export function teamsByLeague(leagueId: string): FootballTeam[] {
  return TEAMS.filter((t) => t.leagueId === leagueId);
}

export function getTeam(id: string): FootballTeam {
  const team = TEAM_MAP.get(id);
  if (!team) throw new Error(`Time desconhecido: ${id}`);
  return team;
}

/** Pool de clubes usados em competições continentais. */
export function cupPool(leagueId: string): FootballTeam[] {
  const confedMap: Record<string, string> = {
    "champions-league": "UEFA",
    "europa-league": "UEFA",
    "conference-league": "UEFA",
    "copa-libertadores": "CONMEBOL",
    "copa-sudamericana": "CONMEBOL",
    "afc-champions-league": "AFC",
    "caf-champions-league": "CAF",
    "concacaf-champions-cup": "CONCACAF",
  };
  const confed = confedMap[leagueId] ?? "UEFA";
  const leagueIds = new Set(LEAGUES.filter((l) => l.confederation === confed && l.type === "league").map((l) => l.id));
  let pool = TEAMS.filter((t) => leagueIds.has(t.leagueId));

  if (leagueId === "champions-league") pool = pool.filter((t) => t.strength >= 80);
  else if (leagueId === "europa-league") pool = pool.filter((t) => t.strength >= 66 && t.strength <= 84);
  else if (leagueId === "conference-league") pool = pool.filter((t) => t.strength >= 56 && t.strength <= 72);
  else if (leagueId === "copa-libertadores") pool = pool.filter((t) => t.strength >= 68);
  else if (leagueId === "copa-sudamericana") pool = pool.filter((t) => t.strength >= 58 && t.strength <= 72);
  else if (leagueId === "afc-champions-league") pool = pool.filter((t) => t.strength >= 60);
  else if (leagueId === "caf-champions-league") pool = pool.filter((t) => t.strength >= 58);
  else if (leagueId === "concacaf-champions-cup") pool = pool.filter((t) => t.strength >= 58);

  return pool.slice(0, 40);
}

/** Clubes europeus de elite para a vitrine do dashboard. */
export const FEATURED_CLUBS = {
  besiktas: "super-lig__besiktas",
  crystalPalace: "premier-league__crystal-palace",
  realMadrid: "la-liga__real-madrid",
  liverpool: "premier-league__liverpool",
  inter: "serie-a__inter",
  bayern: "bundesliga__bayern-munchen",
  psg: "ligue-1__paris-saint-germain",
  flamengo: "brasileirao__flamengo",
};
