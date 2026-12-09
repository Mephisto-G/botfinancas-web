import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { reais, nomeDoMes, paraNumero } from '../../supabase/functions/chat/logica.js';

const mesDeHoje = () =>
  new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }).slice(0, 7);

export default function Configuracoes({ nome, onNome }) {
  const [novoNome, setNovoNome] = useState(nome);
  const [valor, setValor] = useState('');
  const [mes, setMes] = useState(mesDeHoje);
  const [salarios, setSalarios] = useState([]);
  const [aviso, setAviso] = useState('');
  const numero = paraNumero(valor);
  const valorOk = numero > 0 && numero < 1e10;

  // o nome pode chegar depois que a página abriu
  useEffect(() => setNovoNome(nome), [nome]);

  async function carregar() {
    const { data, error } = await supabase.from('salarios').select('mes, valor').order('mes', { ascending: false });
    if (error) setAviso('Não foi possível carregar os salários.');
    else setSalarios(data);
  }

  useEffect(() => { carregar(); }, []);

  async function salvarNome(e) {
    e.preventDefault();
    const limpo = novoNome.trim();
    const { error } = await supabase.from('perfil').upsert({ nome: limpo }, { onConflict: 'usuario_id' });
    if (error) return setAviso('Não foi possível salvar o nome.');
    onNome(limpo);
    setAviso('Nome salvo.');
  }

  async function salvarSalario(e) {
    e.preventDefault();
    if (!valorOk) return setAviso('Digite um valor válido, como 3.700,00.');
    // mesmo mês = substitui o valor
    const { error } = await supabase.from('salarios')
      .upsert({ mes: `${mes}-01`, valor: numero }, { onConflict: 'usuario_id,mes' });
    if (error) return setAviso('Não foi possível salvar o salário.');
    setValor('');
    setAviso('Salário salvo.');
    carregar();
  }

  async function remover(mesRemovido) {
    if (!confirm(`Remover o salário de ${nomeDoMes(mesRemovido)}?`)) return;
    const { error } = await supabase.from('salarios').delete().eq('mes', mesRemovido);
    if (error) return setAviso('Não foi possível remover.');
    setAviso('Salário removido.');
    carregar();
  }

  return (
    <main className="pagina">
      <h1>Configurações</h1>
      {aviso && <p role="status">{aviso}</p>}

      <form className="formulario" onSubmit={salvarNome}>
        <label>
          Seu nome
          <input type="text" maxLength={40} value={novoNome} onChange={(e) => setNovoNome(e.target.value)} />
        </label>
        <button className="botao">Salvar nome</button>
      </form>

      <form className="formulario" onSubmit={salvarSalario}>
        <label>
          Salário líquido mensal (R$)
          <input type="text" inputMode="decimal" required placeholder="3.700,00"
            value={valor} onChange={(e) => setValor(e.target.value)} />
          {valorOk && <small>Será salvo como {reais(numero)}</small>}
        </label>
        <label>
          Vale a partir de
          <input type="month" required value={mes} onChange={(e) => setMes(e.target.value)} />
        </label>
        <button className="botao">Salvar salário</button>
      </form>

      {salarios.length > 0 && (
        <section>
          <h2>Histórico de salários</h2>
          <ul className="lista">
            {salarios.map((s) => (
              <li key={s.mes}>
                <span>A partir de {nomeDoMes(s.mes)}: <strong>{reais(s.valor)}</strong></span>
                <button type="button" className="exemplo" onClick={() => remover(s.mes)}>Remover</button>
              </li>
            ))}
          </ul>
          <p>Meses anteriores ao primeiro cadastro usam o salário mais antigo.</p>
        </section>
      )}
    </main>
  );
}
