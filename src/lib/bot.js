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

// Reduz a imagem antes de enviar (fotos de celular são grandes)
export async function prepararImagem(arquivo) {
  const imagem = await createImageBitmap(arquivo);
  const escala = Math.min(1, 2000 / Math.max(imagem.width, imagem.height));
  const tela = document.createElement('canvas');
  tela.width = Math.round(imagem.width * escala);
  tela.height = Math.round(imagem.height * escala);
  const contexto = tela.getContext('2d');
  contexto.fillStyle = 'white'; // PNG transparente não vira fundo preto
  contexto.fillRect(0, 0, tela.width, tela.height);
  contexto.drawImage(imagem, 0, 0, tela.width, tela.height);
  return { tipo: 'image/jpeg', dados: tela.toDataURL('image/jpeg', 0.85).split(',')[1] };
}
