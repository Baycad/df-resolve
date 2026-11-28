import { Stack } from 'expo-router';

import { BotaoSair } from '../../components/BotaoSair';
import { estiloCabecalho } from '../../components/estiloCabecalho';
import { useSessao } from '../../contexts/sessao';

export default function LayoutLogado() {
  const { admin } = useSessao();
  return (
    <Stack screenOptions={estiloCabecalho}>
      <Stack.Screen name="index" options={{ title: 'DF Resolve', headerRight: () => <BotaoSair /> }} />
      <Stack.Screen name="nova" options={{ title: 'Nova denúncia' }} />
      <Stack.Screen name="denuncia/[id]" options={{ title: 'Denúncia' }} />
      {/* Painel: só para admin. O servidor também recusa (403) quem não é. */}
      <Stack.Protected guard={admin}>
        <Stack.Screen name="admin/index" options={{ title: 'Painel do administrador' }} />
        <Stack.Screen name="admin/[id]" options={{ title: 'Gerenciar denúncia' }} />
      </Stack.Protected>
    </Stack>
  );
}
