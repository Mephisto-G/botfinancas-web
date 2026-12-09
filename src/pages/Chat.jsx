import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import MicButton from '../components/MicButton';
import AnexoImagem from '../components/AnexoImagem';
import Revisao from '../components/Revisao';
import { enviarAoBot, blobParaBase64, prepararImagem } from '../lib/bot';

export default function Chat({ mensagens, setMensagens, texto, setTexto, nome }) {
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
      const { resposta, transcricao, leitura } = await enviarAoBot(await montarCorpo());
      if (transcricao) adicionar({ autor: 'bot', texto: `Ouvi: "${transcricao}"` });
      adicionar(leitura ? { autor: 'bot', leitura } : { autor: 'bot', texto: resposta });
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

  function enviarImagem(arquivo) {
    adicionar({ autor: 'eu', imagem: URL.createObjectURL(arquivo) });
    enviar(async () => ({ imagem: await prepararImagem(arquivo) }));
  }

  // Ctrl+V: envia a imagem copiada, mesmo sem o campo estar selecionado
  useEffect(() => {
    function colar(e) {
      // se houver texto copiado, deixa colar normalmente
      if (e.clipboardData.getData('text/plain')) return;
      const arquivo = [...e.clipboardData.files].find((f) => f.type.startsWith('image/'));
      if (!arquivo) return;
      e.preventDefault();
      if (!enviando) enviarImagem(arquivo);
    }
    document.addEventListener('paste', colar);
    return () => document.removeEventListener('paste', colar);
  });

  const atualizar = (id, mudanca) =>
    setMensagens((atuais) => atuais.map((m) => (m.id === id ? { ...m, ...mudanca } : m)));

  const ativa = mensagens.length > 0;

  return (
    <main className={ativa ? 'chat conversa-ativa' : 'chat'}>
      {ativa && (
        <div className="msg-area" aria-live="polite">
          {mensagens.map((m) => (
            <div key={m.id} className={`msg ${m.autor}`}>
              {m.leitura ? (
                <Revisao leitura={m.leitura} estado={m.estado} onEstado={(estado) => atualizar(m.id, { estado })} />
              ) : m.imagem ? (
                <img src={m.imagem} alt="Imagem enviada" />
              ) : m.audio ? (
                <audio src={m.audio} controls />
              ) : (
                m.texto
              )}
            </div>
          ))}
          {enviando && <div className="msg bot">Pensando...</div>}
          <div ref={fim} />
        </div>
      )}

      <div className="input-area">
        {!ativa && <h1>Como posso ajudar{nome ? `, ${nome}` : ''}?</h1>}
        <form className="input-wrapper" onSubmit={enviarTexto}>
          <input
            type="text"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Digite uma mensagem..."
            aria-label="Mensagem"
          />
          <AnexoImagem onEscolhida={enviarImagem} desativado={enviando} />
          <MicButton onGravado={enviarAudio} desativado={enviando} />
        </form>
        {!ativa && <Link to="/ajuda" className="atalho-ajuda">O que posso pedir?</Link>}
      </div>
    </main>
  );
}
