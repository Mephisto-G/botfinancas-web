import { useEffect, useRef, useState } from 'react';

export default function MicButton({ onGravado, desativado }) {
  const [gravando, setGravando] = useState(false);
  const gravador = useRef(null);

  // desliga o microfone se sair da página no meio da gravação
  useEffect(() => () => {
    const g = gravador.current;
    if (g && g.state !== 'inactive') {
      g.onstop = null;
      g.stop();
      g.stream.getTracks().forEach((t) => t.stop());
    }
  }, []);

  async function iniciar() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const g = new MediaRecorder(stream);
      const pedacos = [];
      g.ondataavailable = (e) => pedacos.push(e.data);
      g.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        // Chrome grava webm; Safari grava mp4
        const tipo = g.mimeType.split(';')[0] || 'audio/webm';
        onGravado(new Blob(pedacos, { type: tipo }));
      };
      g.start();
      gravador.current = g;
      setGravando(true);
    } catch (erro) {
      console.error(erro);
      alert('Não foi possível acessar o microfone. Verifique as permissões.');
    }
  }

  function parar() {
    gravador.current?.stop();
    setGravando(false);
  }

  return (
    <button
      type="button"
      className={gravando ? 'mic-btn gravando' : 'mic-btn'}
      onClick={gravando ? parar : iniciar}
      disabled={desativado && !gravando}
      aria-label={gravando ? 'Parar gravação' : 'Gravar áudio'}
    >
      <span className="mic-icon">
        <span className="mic-head" />
        <span className="mic-stand" />
        <span className="mic-line" />
        <span className="mic-base" />
      </span>
    </button>
  );
}
