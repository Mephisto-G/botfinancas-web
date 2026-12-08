import { useEffect, useRef, useState } from 'react';
import MicButton from '../components/MicButton';
import { enviarAoBot, blobParaBase64 } from '../lib/bot';

export default function Chat({ mensagens, setMensagens }) {
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const fim = useRef(null);

  useEffect(() => {
    fim.current?.scrollIntoView({ block: 'end' });
  }, [mensagens, enviando]);

  const adicionar = (msg) =>
    setMensagens((atuais) => [...atuais, { id: crypto.randomUUID(), ...msg }]);

  async function enviar(montarCorpo) {
    setEnviando(true);
    try {
      const { resposta, transcricao } = await enviarAoBot(await montarCorpo());
      if (transcricao) adicionar({ autor: 'bot', texto: `Ouvi: "${transcricao}"` });
      adicionar({ autor: 'bot', texto: resposta });
    } catch (erro) {
      console.error(erro);
      adicionar({ autor: 'bot', texto: '❌ Não consegui processar. Tente novamente.' });
    } finally {
      setEnviando(false);
    }
  }

  function enviarTexto(e) {
    e.preventDefault();
    const limpo = texto.trim();
    if (!limpo || enviando) return;
    adicionar({ autor: 'eu', texto: limpo });
    setTexto('');
    enviar(() => ({ texto: limpo }));
  }

  function enviarAudio(blob) {
    adicionar({ autor: 'eu', audio: URL.createObjectURL(blob) });
    enviar(async () => ({ audio: { tipo: blob.type === 'audio/mp4' ? 'audio/m4a' : blob.type, dados: await blobParaBase64(blob) } }));
  }

  const ativa = mensagens.length > 0;

  return (
    <main className={ativa ? 'chat conversa-ativa' : 'chat'}>
      {ativa && (
        <div className="msg-area" aria-live="polite">
          {mensagens.map((m) => (
            <div key={m.id} className={`msg ${m.autor}`}>
              {m.audio ? <audio src={m.audio} controls /> : m.texto}
            </div>
          ))}
          {enviando && <div className="msg bot">Pensando...</div>}
          <div ref={fim} />
        </div>
      )}

      <div className="input-area">
        {!ativa && <h1>Como posso ajudar?</h1>}
        <form className="input-wrapper" onSubmit={enviarTexto}>
          <input
            type="text"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Digite uma mensagem..."
            aria-label="Mensagem"
          />
          <MicButton onGravado={enviarAudio} desativado={enviando} />
        </form>
      </div>
    </main>
  );
}
