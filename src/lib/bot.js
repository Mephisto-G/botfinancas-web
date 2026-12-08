import { supabase } from './supabase';

// Envia { texto } ou { audio } para a Edge Function "chat"
export async function enviarAoBot(corpo) {
  const { data, error } = await supabase.functions.invoke('chat', { body: corpo });
  if (error) throw error;
  return data;
}

export function blobParaBase64(blob) {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(leitor.result.split(',')[1]);
    leitor.onerror = () => reject(leitor.error);
    leitor.readAsDataURL(blob);
  });
}
