// Estas duas chaves são públicas por natureza (o Supabase foi feito para isso).
// A segurança vem das regras RLS na base de dados, não de esconder estas chaves.
// Onde as encontrar: Supabase > Project Settings > API.
// NUNCA coloques aqui a chave "service_role" (essa é secreta).
export const SUPABASE_URL = 'COLA_AQUI_O_PROJECT_URL';
export const SUPABASE_ANON_KEY = 'COLA_AQUI_A_ANON_PUBLIC_KEY';

export const SITE_NAME = 'Dani.digital_';
