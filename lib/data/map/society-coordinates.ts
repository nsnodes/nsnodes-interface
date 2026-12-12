/**
 * Map coordinates for societies, keyed by societyNameToSlug(name).
 *
 * Seeded from the Cartographers Shared Ground atlas (cartographers/src/lib/fieldMap.ts).
 * `approximate` means the pin is a point inside the country or region, not the actual site.
 * Societies with no entry here are listed under "Global or no pin" on /map/atlas instead of being guessed.
 * Later this moves to lat/lng columns on the societies table; keep this file as the fallback.
 */
export interface SocietyCoordinate {
  lat: number;
  lng: number;
  approximate?: boolean;
}

export const SOCIETY_COORDINATES: Record<string, SocietyCoordinate> = {
  "4seas": { lat: 18.79, lng: 98.99 }, // 4seas · Chiang Mai, Thailand
  "afropolitan": { lat: 6.52, lng: 3.38, approximate: true }, // Afropolitan · Africa, Brazil, USA
  "aleph-citadel": { lat: -34.6, lng: -58.38, approximate: true }, // Aleph Citadel · Argentina
  "aleph-crecimiento": { lat: -34.56, lng: -58.46, approximate: true }, // Aleph Crecimiento · Argentina
  "amagi-life": { lat: 9.73, lng: 100.01 }, // Amagi Life · Koh Phangan, Thailand
  "anden": { lat: -32.89, lng: -68.83 }, // Andén · Mendoza, Argentina
  "apollo-innovation-commons": { lat: 37.75, lng: -122.42 }, // Apollo Innovation Commons · San Francisco, United States
  "arc": { lat: 3.14, lng: 101.69, approximate: true }, // Arc · Malaysia
  "arcadia": { lat: 19.43, lng: -99.13 }, // Arcadia · Mexico City, Mexico
  "archipelibero": { lat: 36.04, lng: 14.25 }, // Archipelibero · Gozo, Malta
  "arkpad": { lat: 7.07, lng: 125.71 }, // ArkPad · Samal Island, Philippines
  "atlantea": { lat: 38.72, lng: -9.14, approximate: true }, // Atlantea · Portugal
  "catawba-cdez": { lat: 34.92, lng: -81.03 }, // Catawba (CDEZ) · United States
  "ciudad-cayala": { lat: 14.61, lng: -90.49 }, // Ciudad Cayalá · Guatemala City, Guatemala
  "ciudad-morazan": { lat: 15.61, lng: -87.95 }, // Ciudad Morazán · Honduras
  "cosmo-local-credit": { lat: -3.63, lng: 39.85 }, // Cosmo-Local Credit · Kilifi, Kenya
  "cryptocity": { lat: 10.99, lng: -63.9 }, // Cryptocity · Venezuela
  "culdesac": { lat: 33.43, lng: -111.94 }, // Culdesac · USA, Canada
  "cyberia": { lat: -8.65, lng: 115.17 }, // Cyberia · Indonesia
  "destiny": { lat: 17.3, lng: -62.72, approximate: true }, // Destiny · Saint Kitts and Nevis
  "dhun": { lat: 26.91, lng: 75.79 }, // Dhun · Jaipur, India
  "don-t-die": { lat: 34.05, lng: -118.24, approximate: true }, // Don't Die · USA
  "edge-catskills": { lat: 42.1, lng: -74.4, approximate: true }, // Edge Catskills · Catskills, United States
  "el-pantano": { lat: -34.3, lng: -58.6 }, // El Pantano · Paraná Delta, Argentina
  "elenarda": { lat: 39.5, lng: -98, approximate: true }, // Elenarda · USA
  "eleutheria": { lat: -8.52, lng: 179.2, approximate: true }, // Eleutheria · Tuvalu, Bougainville
  "emerge-lakefront": { lat: 59.33, lng: 18.07 }, // Emerge Lakefront · Stockholm, Sweden
  "emerging-earth-residency": { lat: -8.37, lng: 115.13 }, // Emerging Earth Residency · Bali, Indonesia
  "esmeralda": { lat: 38.61, lng: -122.87 }, // Esmeralda · USA
  "evolution-free-zone": { lat: 9.75, lng: -83.75, approximate: true }, // Evolution Free Zone · Costa Rica
  "floripa-institute-of-technology": { lat: -27.58, lng: -48.56 }, // Floripa Institute of Technology · Florianópolis, Brazil
  "floripadez": { lat: -27.6, lng: -48.53 }, // FloripaDEZ · Florianópolis, Brazil
  "founder-haus": { lat: -27.55, lng: -48.43 }, // Founder Haus · Florianópolis, Brazil
  "free-commune": { lat: 40.42, lng: -3.7, approximate: true }, // Free Commune · Spain
  "free-madeira": { lat: 32.65, lng: -16.91 }, // FREE Madeira · Madeira, Portugal
  "free-republic-of-verdis": { lat: 45.6, lng: 19 }, // Free Republic of Verdis · Croatia / Serbia
  "free-state-project": { lat: 43.21, lng: -71.54 }, // Free State Project · New Hampshire, USA
  "freeth-m": { lat: 39.4, lng: -8.2, approximate: true }, // Freeth'm · Portugal, Spain
  "freo-neuhaus": { lat: -32.06, lng: 115.75 }, // Freo Neuhaus · Fremantle, Australia
  "frontier-hub": { lat: -27.62, lng: -48.5 }, // Frontier Hub · Florianópolis, Brazil
  "frontier-tower": { lat: 37.78, lng: -122.41 }, // Frontier Tower · San Francisco, USA
  "gelephu-mindfulness-city": { lat: 26.87, lng: 90.49 }, // Gelephu Mindfulness City · Bhutan
  "hualien-cloud-hub": { lat: 23.99, lng: 121.6 }, // Hualien Cloud Hub · Hualien, Taiwan
  "infinita": { lat: 16.33, lng: -86.53 }, // Infinita · Roatán, Honduras
  "invisible-garden": { lat: 18.76, lng: 99.02, approximate: true }, // Invisible Garden · Thailand
  "ipe-city": { lat: -27.44, lng: -48.5 }, // Ipê City · Brazil
  "isla-de-lobos": { lat: -35.03, lng: -54.88 }, // Isla de Lobos · Uruguay
  "jungli-the-nomad": { lat: 15.3, lng: 74.6, approximate: true }, // Jungli the Nomad · Karnataka, India
  "la-ecovilla": { lat: 9.94, lng: -84.53 }, // La Ecovilla · San Mateo, Costa Rica
  "liberland": { lat: 45.77, lng: 18.87 }, // Liberland · Croatia / Serbia
  "liberstad": { lat: 58.36, lng: 7.55 }, // Liberstad · Norway
  "loci": { lat: 36.5, lng: -95.5, approximate: true }, // Loci · USA
  "magic-island": { lat: -27.64, lng: -48.47 }, // Magic Island · Florianópolis, Brazil
  "meridia": { lat: 30.29, lng: -97.72 }, // Meridia · Austin, United States
  "metastate": { lat: 47.17, lng: 8.52, approximate: true }, // Metastate · Switzerland
  "metropolis-global": { lat: 38.5, lng: -101, approximate: true }, // Metropolis Global · USA
  "mirai-tech-city": { lat: 34.69, lng: 135.19 }, // Mirai Tech City · Kobe, Japan
  "monasteryx": { lat: 19.91, lng: 99.83, approximate: true }, // MonasteryX · Northern Thailand
  "montelibero": { lat: 42.1, lng: 19.1, approximate: true }, // Montelibero · Montenegro
  // Network School is in Forest City, Johor, Malaysia. The societies table still says Kazakhstan, so the Cartographers seed (Astana) was wrong.
  "network-school": { lat: 1.4, lng: 103.62 }, // Network School · Forest City, Malaysia
  "netx-state": { lat: -31.4, lng: -64.18, approximate: true }, // Netx State · Argentina
  "nomad-nation": { lat: 14.07, lng: -87.2, approximate: true }, // Nomad Nation · Honduras, USA
  "oasa": { lat: 47.37, lng: 8.54, approximate: true }, // OASA · Switzerland
  "open-source-village": { lat: 50.85, lng: 4.35 }, // Open Source Village · Brussels, Belgium
  "our-world": { lat: -6.16, lng: 39.2, approximate: true }, // Our World · Zanzibar, Tanzania
  "our-world-game": { lat: 51.5, lng: -0.12, approximate: true }, // Our World (game) · UK
  "palestra": { lat: 13.69, lng: -89.22, approximate: true }, // Palestra · El Salvador
  "panarmenian": { lat: 40.18, lng: 44.51, approximate: true }, // Panarmenian · Armenia
  "plumia": { lat: 31.63, lng: -8, approximate: true }, // Plumia · Morocco
  "praxis": { lat: 40.71, lng: -74, approximate: true }, // Praxis · USA, Canada, Europe
  "proof-of-retreat": { lat: 16.05, lng: 108.2, approximate: true }, // Proof of Retreat · Vietnam
  "prospera": { lat: 16.37, lng: -86.47 }, // Próspera · Roatán, Honduras
  "protopia": { lat: 10.5, lng: -84.9 }, // Protopia · La Cabanga, Costa Rica
  "protoville-busan": { lat: 35.18, lng: 129.08 }, // ProtoVille Busan · Busan, South Korea
  "reliance-met-city": { lat: 28.61, lng: 76.66 }, // Reliance MET City · Jhajjar, India
  "samana-group": { lat: 19.2, lng: -69.33, approximate: true }, // Samana Group · Dominican Republic
  "sanctuary": { lat: 18.77, lng: 98.95 }, // Sanctuary · Chiang Mai, Thailand
  "satoshi-lake": { lat: 13.67, lng: -89.05, approximate: true }, // Satoshi Lake · El Salvador
  "sealand": { lat: 51.89, lng: 1.48 }, // Sealand · UK
  "shanhaiwoo": { lat: 18.81, lng: 98.95 }, // ShanhaiWoo · Chiang Mai, Thailand
  "small-farm-cities": { lat: -13.96, lng: 33.79, approximate: true }, // Small Farm Cities · Malawi
  "sri-lanka-startup-zone": { lat: 6.93, lng: 79.86, approximate: true }, // Sri Lanka Startup Zone · Sri Lanka
  "bitcoin-district": { lat: 38.9, lng: -77.04 }, // The Bitcoin District · Washington, DC, USA
  "spacers-guild": { lat: 41, lng: -90, approximate: true }, // The Spacers Guild · USA
  "venus-project": { lat: 27.07, lng: -81.36 }, // The Venus Project · Venus, Florida, USA
  "toyota-woven-city": { lat: 35.17, lng: 138.91 }, // Toyota Woven City · Susono, Japan
  "traditional-dream-factory": { lat: 38, lng: -8.56 }, // Traditional Dream Factory · Abela, Portugal
  "valley-of-the-commons": { lat: 47.73, lng: 15.85 }, // Valley of the Commons · Höllental, Austria
  "vibe-camp": { lat: 39.4, lng: -76.6, approximate: true }, // Vibe Camp · USA
  "vitalist-bay": { lat: 37.87, lng: -122.27 }, // Vitalist Bay · Berkeley, USA
  "viva-city": { lat: 35, lng: -106, approximate: true }, // Viva City · USA
  "world-community-network": { lat: 42, lng: -84, approximate: true }, // World Community Network · USA
  "xenoria-city": { lat: 18.8, lng: 98.99 }, // Xenoria City · Chiang Mai, Thailand
  "zelar-city": { lat: 50.11, lng: 8.68, approximate: true }, // Zelar City · Germany
  "zeta-house": { lat: 30.25, lng: -97.76 }, // Zeta House · Austin, USA
  "zo-village": { lat: 36.89, lng: 138.18 }, // Zō Village · Myōkō Kōgen, Japan
  "zu-grama": { lat: 12.97, lng: 77.59, approximate: true }, // Zu-Grama · India
  "zuafrique": { lat: -1.29, lng: 36.82, approximate: true }, // ZuAfrique · Kenya
  "zuberlin": { lat: 52.52, lng: 13.41 }, // ZuBerlin · Berlin, Germany
  "zucity": { lat: 36.65, lng: 138.18 }, // ZuCity · Nagano, Japan
  "zugeorgia": { lat: 41.72, lng: 44.79, approximate: true }, // ZuGeorgia · Georgia
  "zuitzerland": { lat: 46.95, lng: 7.45, approximate: true }, // Zuitzerland · Switzerland
  "zukas": { lat: 36.2, lng: 29.64 }, // Zukas · Kaş, Turkey
  "zuzalu": { lat: 42.43, lng: 18.7, approximate: true }, // Zuzalu · Montenegro
};
