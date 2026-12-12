// Country-aware hints: which public registers to search, and the supplier's business language (used for the RFQ).
const COUNTRIES = [
  { re: /china|prc|guangdong|zhejiang|jiangsu|shenzhen|shanghai/i, registry: 'business license unified social credit code registered company', language: 'Simplified Chinese' },
  { re: /hong kong/i, registry: 'Companies Registry Hong Kong CR number', language: 'Traditional Chinese' },
  { re: /taiwan/i, registry: 'company registration Taiwan unified business number', language: 'Traditional Chinese' },
  { re: /india/i, registry: 'CIN company registration MCA zaubacorp', language: 'Hindi' },
  { re: /pakistan/i, registry: 'SECP company registration', language: 'Urdu' },
  { re: /bangladesh/i, registry: 'RJSC company registration', language: 'Bengali' },
  { re: /vietnam|viet nam/i, registry: 'enterprise registration tax code masothue', language: 'Vietnamese' },
  { re: /turkey|türkiye|turkiye/i, registry: 'ticaret sicil MERSIS company registration', language: 'Turkish' },
  { re: /indonesia/i, registry: 'NIB company registration AHU', language: 'Indonesian' },
  { re: /thailand/i, registry: 'DBD company registration Thailand', language: 'Thai' },
  { re: /malaysia/i, registry: 'SSM company registration', language: 'Malay' },
  { re: /korea/i, registry: 'business registration number Korea', language: 'Korean' },
  { re: /japan/i, registry: 'corporate number houjin bangou', language: 'Japanese' },
  { re: /germany|deutschland/i, registry: 'Handelsregister HRB', language: 'German' },
  { re: /italy|italia/i, registry: 'registro imprese partita IVA', language: 'Italian' },
  { re: /spain|españa/i, registry: 'registro mercantil CIF', language: 'Spanish' },
  { re: /france/i, registry: 'SIREN SIRET societe.com', language: 'French' },
  { re: /poland|polska/i, registry: 'KRS NIP company registration', language: 'Polish' },
  { re: /united kingdom|\buk\b|england|scotland|wales/i, registry: 'Companies House company number', language: 'English' },
  { re: /united states|\busa\b|\bus\b|america/i, registry: 'secretary of state business entity OpenCorporates', language: 'English' },
  { re: /mexico|méxico/i, registry: 'RFC empresa registro', language: 'Spanish' },
  { re: /brazil|brasil/i, registry: 'CNPJ empresa', language: 'Portuguese' },
  { re: /egypt/i, registry: 'commercial register Egypt', language: 'Arabic' },
  { re: /uae|emirates|dubai/i, registry: 'trade license UAE', language: 'Arabic' },
];

function find(country) {
  return COUNTRIES.find((c) => c.re.test(country || ''));
}

export function registryTerms(country) {
  return find(country)?.registry || 'company registration OpenCorporates';
}

export function localLanguage(country) {
  return find(country)?.language || 'English';
}
