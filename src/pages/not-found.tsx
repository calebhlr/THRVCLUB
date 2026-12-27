import { Link } from 'react-router';
import { buttonClass, Message, useTitle } from '../components/ui';

export function NotFoundPage({ what = 'Página não encontrada' }: { what?: string }) {
  useTitle(what);
  return <div className="shell"><Message title={what} action={<Link to="/members/library" className={buttonClass()}>Ir para a biblioteca</Link>}>O endereço pode ter mudado ou o conteúdo saiu do ar.</Message></div>;
}
