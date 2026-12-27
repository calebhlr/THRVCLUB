import { describe, expect, it } from 'vitest';
import { canWatch, computeStats, formatDuration, getAdjacentLessons, getProgressState, getResumeLesson, flattenLessons, searchCatalog, slugify } from '../shared/rules';
import type { Course, LessonSummary } from '../shared/types';
import { buildEmbedUrl, isFinished, parseVideoInput, PLAYER_ORIGINS, playerHandshake, videoToInput } from '../shared/video';

const lesson = (id: string, extra: Partial<LessonSummary> = {}): LessonSummary =>
  ({ id, slug: id, title: id, durationSeconds: 60, isPreview: false, completed: false, locked: false, ...extra });
const modules = [
  { id: 'm1', title: 'M1', lessons: [lesson('a', { completed: true }), lesson('b')] },
  { id: 'm2', title: 'M2', lessons: [lesson('c')] },
];

describe('aulas e progresso', () => {
  it('passa de um módulo para o outro', () => {
    const all = flattenLessons(modules);
    expect(getAdjacentLessons(all, 'b').next?.id).toBe('c');
    expect(getAdjacentLessons(all, 'c').previous?.id).toBe('b');
    expect(getAdjacentLessons(all, 'a').previous).toBeNull();
    expect(getAdjacentLessons(all, 'c').next).toBeNull();
    expect(getAdjacentLessons(all, 'x')).toEqual({ previous: null, next: null });
  });
  it('calcula totais, inclusive de curso vazio', () => {
    expect(computeStats(modules)).toEqual({ lessonCount: 3, completedCount: 1, durationSeconds: 180, percent: 33 });
    expect(computeStats([]).percent).toBe(0);
  });
  it('só chega a 100% com tudo concluído', () => {
    const lessons = Array.from({ length: 300 }, (_, i) => lesson(String(i), { completed: i > 0 }));
    expect(computeStats([{ id: 'm', title: '', lessons }]).percent).toBe(99);
  });
  it('retoma da próxima pendente', () => {
    const all = flattenLessons(modules);
    expect(getResumeLesson(all, null)?.id).toBe('b');
    expect(getResumeLesson(all, 'c')?.id).toBe('c');
    expect(getResumeLesson([lesson('a'), lesson('b', { completed: true })], 'b')?.id).toBe('a');
    expect(getResumeLesson([lesson('a', { completed: true })], 'a')).toBeNull();
    expect(getResumeLesson([lesson('a', { locked: true }), lesson('b')], null)?.id).toBe('b');
  });
  it('classifica a situação do curso', () => {
    expect(getProgressState({ modules, lastViewedAt: 1 })).toBe('in-progress');
    expect(getProgressState({ modules: [{ id: 'm', title: '', lessons: [lesson('a')] }], lastViewedAt: null })).toBe('not-started');
    expect(getProgressState({ modules: [{ id: 'm', title: '', lessons: [lesson('a', { completed: true })] }], lastViewedAt: 1 })).toBe('completed');
  });
  it.each([[0, '0 min'], [20, 'menos de 1 min'], [600, '10 min'], [3600, '1h'], [6000, '1h 40min'], [7199, '2h']])('formata %i s como %s', (s, text) => {
    expect(formatDuration(s)).toBe(text);
  });
  it('libera por matrícula, prévia ou admin', () => {
    expect(canWatch({ role: 'member', enrolled: false, isPreview: false })).toBe(false);
    expect(canWatch({ role: 'member', enrolled: true, isPreview: false })).toBe(true);
    expect(canWatch({ role: 'member', enrolled: false, isPreview: true })).toBe(true);
    expect(canWatch({ role: 'admin', enrolled: false, isPreview: false })).toBe(true);
  });
  it('busca sem depender de acento', () => {
    const course = { title: 'Introdução ao vídeo', summary: '', category: '', instructor: '', modules } as unknown as Course;
    expect(searchCatalog([course], 'introducao').courses).toHaveLength(1);
    expect(searchCatalog([course], '  ').courses).toHaveLength(0);
    expect(slugify('Produção & Edição!')).toBe('producao-edicao');
    expect(slugify('!!!')).toBe('item');
  });
});

describe('vídeo', () => {
  it.each([
    'https://www.youtube.com/watch?v=aqz-KE-bpKQ&t=10s', 'https://youtu.be/aqz-KE-bpKQ?si=x', 'youtube.com/shorts/aqz-KE-bpKQ',
    'https://www.youtube.com/embed/aqz-KE-bpKQ', '<iframe width="1" src="https://www.youtube.com/embed/aqz-KE-bpKQ?si=1"></iframe>',
  ])('lê YouTube: %s', (input) => {
    expect(parseVideoInput(input)).toEqual({ provider: 'youtube', videoId: 'aqz-KE-bpKQ', hash: null });
  });
  it.each([
    'https://vk.com/video-22822305_456239018', 'https://vkvideo.ru/video-22822305_456239018',
    'https://vk.com/videos-1?z=video-22822305_456239018%2Fpl_-1', 'https://vk.ru/video-22822305_456239018',
    '<iframe src="https://vk.ru/video_ext.php?oid=-22822305&id=456239018&hd=2"></iframe>',
  ])('lê VK: %s', (input) => {
    expect(parseVideoInput(input)).toEqual({ provider: 'vk', videoId: '-22822305_456239018', hash: null });
  });
  it('preserva o hash do VK de ida e volta', () => {
    const video = parseVideoInput('<iframe src="https://vk.com/video_ext.php?oid=-1&amp;id=2&amp;hash=abc123&amp;hd=2"></iframe>');
    expect(video).toEqual({ provider: 'vk', videoId: '-1_2', hash: 'abc123' });
    expect(buildEmbedUrl(video!)).toContain('hash=abc123');
    expect(parseVideoInput(videoToInput(video))).toEqual(video);
  });
  it.each(['', 'qualquer coisa', 'https://youtube.com.exemplo.com/watch?v=aqz-KE-bpKQ', 'https://vimeo.com/1', 'javascript:alert(1)', 'https://youtu.be/curto'])('recusa: %s', (input) => {
    expect(parseVideoInput(input)).toBeNull();
  });
  it('aceita mensagens do player do VK vindas de vk.ru', () => {
    expect(PLAYER_ORIGINS.vk).toContain('https://vk.ru');
  });
  it('manda o aviso que cada player espera para começar a enviar eventos', () => {
    expect(playerHandshake('vk')).toEqual({ method: 'init' });
    expect(JSON.parse(playerHandshake('youtube') as string)).toEqual({ event: 'listening', id: 1, channel: 'widget' });
  });
  it.each([
    ['vk', { event: 'ended' }],
    ['youtube', JSON.stringify({ event: 'onStateChange', info: 0 })],
    ['youtube', JSON.stringify({ event: 'infoDelivery', info: { playerState: 0, currentTime: 10 } })],
  ] as const)('reconhece o fim do vídeo (%s)', (provider, message) => {
    expect(isFinished(provider, message)).toBe(true);
  });
  it.each([
    ['vk', { event: 'timeupdate' }],
    ['vk', { event: 'paused' }],
    ['youtube', JSON.stringify({ event: 'onStateChange', info: 1 })],
    ['youtube', JSON.stringify({ event: 'infoDelivery', info: { playerState: 1 } })],
    ['youtube', 'não é json'],
    ['vk', null],
  ] as const)('não conclui com outras mensagens (%s)', (provider, message) => {
    expect(isFinished(provider, message)).toBe(false);
  });
});
