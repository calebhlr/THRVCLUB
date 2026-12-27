import { Component, type ReactNode } from 'react';
import { Button, Message } from './ui';

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override componentDidCatch(error: unknown) { console.error('[VideoLibrary]', error); }
  override render() {
    if (!this.state.failed) return this.props.children;
    return <main className="shell"><Message title="Esta página travou" action={<Button onClick={() => window.location.reload()}>Recarregar</Button>}>Recarregue para continuar. Seu progresso está salvo.</Message></main>;
  }
}
