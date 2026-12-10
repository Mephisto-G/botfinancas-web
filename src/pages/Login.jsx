import { useState } from 'react';
import { supabase } from '../lib/supabase';

export default function Login() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [aviso, setAviso] = useState('');
  const [carregando, setCarregando] = useState(false);

  const teste = {
    email: import.meta.env.VITE_TESTE_EMAIL,
    senha: import.meta.env.VITE_TESTE_SENHA,
  };

  async function entrarComoTeste() {
    setCarregando(true);
    setAviso('');
    const { error } = await supabase.auth.signInWithPassword({ email: teste.email, password: teste.senha });
    if (error) setAviso('A conta de teste não está disponível no momento.');
    setCarregando(false);
  }

  async function enviar(e) {
    e.preventDefault();
    const criar = e.nativeEvent.submitter?.value === 'criar';
    setCarregando(true);
    setAviso('');
    const credenciais = { email, password: senha };
    const { data, error } = criar
      ? await supabase.auth.signUp(credenciais)
      : await supabase.auth.signInWithPassword(credenciais);
    if (error) setAviso(error.message);
    else if (criar && !data.session) setAviso('Confira seu e-mail para confirmar a conta.');
    setCarregando(false);
  }

  return (
    <main className="pagina login">
      <h1>BotFinanças</h1>
      <form onSubmit={enviar}>
        <input type="email" required placeholder="E-mail" aria-label="E-mail"
          value={email} onChange={(e) => setEmail(e.target.value)} />
        <input type="password" required minLength={6} placeholder="Senha" aria-label="Senha"
          value={senha} onChange={(e) => setSenha(e.target.value)} />
        <button className="botao" value="entrar" disabled={carregando}>Entrar</button>
        <button className="botao secundario" value="criar" disabled={carregando}>Criar conta</button>
        {teste.email && teste.senha && (
          <>
            <button type="button" className="botao secundario" disabled={carregando} onClick={entrarComoTeste}>
              Testar o app
            </button>
            <small>Conta de demonstração compartilhada, com limite de mensagens por hora..</small>
          </>
        )}
      </form>
      {aviso && <p role="alert">{aviso}</p>}
    </main>
  );
}
