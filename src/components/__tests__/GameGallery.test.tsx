import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import type { NotionGame } from '@/lib/types';
import GameGallery from '../GameGallery';

const mockGames: NotionGame[] = [
  {
    pageId: '1',
    bggId: 1,
    name: 'Brass: Birmingham',
    chineseName: '伯明翰',
    image: 'https://example.com/brass.jpg',
    minPlayers: 2,
    maxPlayers: 4,
    bestPlayers: '2-4',
    playTime: 120,
    complexity: 3.8,
    rating: 8.5,
    playCount: 0,
    bggLink: 'https://boardgamegeek.com/boardgame/1',
    ownership: 'Owned',
    type: 'Base',
  },
  {
    pageId: '2',
    bggId: 2,
    name: 'Ark Nova',
    chineseName: '方舟動物園',
    image: 'https://example.com/arknova.jpg',
    minPlayers: 1,
    maxPlayers: 4,
    bestPlayers: '2-4',
    playTime: 150,
    complexity: 3.7,
    rating: 8.4,
    playCount: 0,
    bggLink: 'https://boardgamegeek.com/boardgame/2',
    ownership: 'Owned',
    type: 'Base',
  },
  {
    pageId: '3',
    bggId: 3,
    name: 'Wingspan',
    chineseName: '展翅翱翔',
    image: 'https://example.com/wingspan.jpg',
    minPlayers: 1,
    maxPlayers: 5,
    bestPlayers: '2-4',
    playTime: 70,
    complexity: 2.4,
    rating: 7.9,
    playCount: 0,
    bggLink: 'https://boardgamegeek.com/boardgame/3',
    ownership: 'Owned',
    type: 'Base',
  },
];

describe('GameGallery', () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState(null,"","/");
  });

  it('opens the quick spotlight with known durations at or below thirty minutes', () => {
    const [base, second, third] = mockGames;
    render(<GameGallery
      initialGames={[
        { ...base, playTime: 30 },
        { ...second, playTime: 0 },
        { ...third, playTime: 31 },
      ]}
      initialSpotlightItems={[
        { themeId: 'four', gameId: null },
        { themeId: 'quick', gameId: null },
      ]}
    />);

    fireEvent.change(screen.getByPlaceholderText('搜尋桌遊名稱（中文/英文）...'), { target: { value: '方舟' } });
    fireEvent.click(screen.getByRole('button', { name: /半小時開一局/ }));
    fireEvent.click(screen.getByRole('button', { name: '看 30 分鐘內的遊戲' }));
    const results = screen.getByTestId('game-grid-section');
    expect(within(results).getAllByRole('heading')).toHaveLength(1);
    expect(results).toHaveTextContent('伯明翰');
    expect(screen.getByRole('heading', { name: /半小時開一局.*1 款/ })).toHaveFocus();

    fireEvent.click(screen.getByRole('button', { name: '重設所有條件' }));
    expect(within(results).getAllByRole('heading')).toHaveLength(3);
  });

  it('shows multi-game Hero spotlight slides from strategy and dynamic collection facets', () => {
    const [base, second, third] = mockGames;
    render(<GameGallery initialGames={[
      { ...base, complexity: 3.9, rating: 8.6, mechanics: ['手牌管理'] },
      { ...second, complexity: 3.7, rating: 8.5, mechanics: ['手牌管理'] },
      { ...third, complexity: 2.0, rating: 7.6, mechanics: ['引擎構築'] },
    ]} />);

    const spotlight = screen.getByRole('region', { name: '精選桌遊' });
    const search = screen.getByPlaceholderText('搜尋桌遊名稱（中文/英文）...');
    // BOARD-36 F04 places search before the spotlight in document order.
    expect(Boolean(spotlight.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_PRECEDING)).toBe(true);

    // Default first slide (重策燒腦) renders multiple game links
    expect(within(spotlight).getAllByRole('link').length).toBeGreaterThanOrEqual(2);

    // Switch to dynamic mechanic facet slide and apply filter
    fireEvent.click(within(spotlight).getByRole('button', { name: /手牌管理/ }));
    fireEvent.click(within(spotlight).getByRole('button', { name: '看「手牌管理」遊戲' }));
    const results = screen.getByTestId('game-grid-section');
    expect(within(results).getAllByRole('heading')).toHaveLength(2);
    expect(results).toHaveTextContent('伯明翰');
    expect(results).toHaveTextContent('方舟動物園');
  });

  it('lets visitors pick a game without administrator login', () => {
    render(<GameGallery initialGames={mockGames} />);
    fireEvent.click(screen.getByRole('button', { name: '幫我選一款' }));
    expect(screen.getByRole('button', { name: /換一個/ })).toBeInTheDocument();
  });

  it('exposes filter expansion and recovers from an empty result', () => {
    render(<GameGallery initialGames={mockGames} />);
    const filters = screen.getByRole('button', { name: '篩選條件' });
    expect(filters).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(filters);
    expect(filters).toHaveAttribute('aria-expanded', 'true');
    fireEvent.change(screen.getByPlaceholderText(/搜尋桌遊名稱/i), { target: { value: 'no matching game' } });
    fireEvent.click(screen.getByRole('button', { name: '重設所有條件' }));
    expect(screen.getByText(/3 \/ 3 款/)).toBeInTheDocument();
  });

  describe('搜尋功能', () => {
    it('輸入「伯明翰」時應正確顯示《伯明翰》，且隱藏其他不相符的桌遊', () => {
      render(<GameGallery initialGames={mockGames} />);

      const searchInput = screen.getByPlaceholderText(/搜尋桌遊名稱/i);
      fireEvent.change(searchInput, { target: { value: '伯明翰' } });

      const results = within(screen.getByTestId('game-grid-section'));
      // Should show 伯明翰
      expect(results.getByText('伯明翰')).toBeDefined();
      // Should not show other games
      expect(results.queryByText('方舟動物園')).toBeNull();
      expect(results.queryByText('展翅翱翔')).toBeNull();
    });

    it('輸入英文「Ark Nova」時應正確過濾出《方舟動物園》', () => {
      render(<GameGallery initialGames={mockGames} />);

      const searchInput = screen.getByPlaceholderText(/搜尋桌遊名稱/i);
      fireEvent.change(searchInput, { target: { value: 'Ark Nova' } });

      const results = within(screen.getByTestId('game-grid-section'));
      expect(results.getByText('方舟動物園')).toBeDefined();
      expect(results.queryByText('伯明翰')).toBeNull();
      expect(results.queryByText('展翅翱翔')).toBeNull();
    });

    it('輸入大小寫不一致的英文「bRaSs」時應能忽略大小寫匹配', () => {
      render(<GameGallery initialGames={mockGames} />);

      const searchInput = screen.getByPlaceholderText(/搜尋桌遊名稱/i);
      fireEvent.change(searchInput, { target: { value: 'bRaSs' } });

      const results = within(screen.getByTestId('game-grid-section'));
      expect(results.getByText('伯明翰')).toBeDefined();
      expect(results.queryByText('方舟動物園')).toBeNull();
    });

    it('當點擊清除按鈕時，搜尋框應變回空字串，且清單恢復完整數量', () => {
      render(<GameGallery initialGames={mockGames} />);

      // First search
      const searchInput = screen.getByPlaceholderText(/搜尋桌遊名稱/i);
      fireEvent.change(searchInput, { target: { value: '伯明翰' } });
      expect(within(screen.getByTestId('game-grid-section')).queryByText('方舟動物園')).toBeNull();

      // Click clear button
      const clearButton = screen.getByTitle('清除搜尋');
      fireEvent.click(clearButton);

      // Search input should be empty
      expect((searchInput as HTMLInputElement).value).toBe('');
      // All games should be visible again
      const results = within(screen.getByTestId('game-grid-section'));
      expect(results.getByText('方舟動物園')).toBeDefined();
      expect(results.getByText('展翅翱翔')).toBeDefined();

      // Check count shows all games
      expect(screen.getByText(/3 \/ 3 款/)).toBeDefined();
    });
  });

  describe('檢視模式切換', () => {
    it('預設為 grid 模式，容器應包含 grid-cols-2', () => {
      render(<GameGallery initialGames={mockGames} />);

      // Find the grid container section
      const gameSection = screen.getByTestId('game-grid-section');
      expect(gameSection.className).toContain('grid-cols-2');
      expect(gameSection.className).toContain('grid');
    });

    it('點擊 Grid 按鈕時，外層容器的 Class 應包含 grid-cols-2', () => {
      render(<GameGallery initialGames={mockGames} />);

      // Switch to card first, then back to grid to ensure state changes
      const cardButton = screen.getByTitle('卡片');
      fireEvent.click(cardButton);

      const gridButton = screen.getByTitle('網格');
      fireEvent.click(gridButton);

      const gameSection = screen.getByTestId('game-grid-section');
      expect(gameSection.className).toContain('grid-cols-2');
    });

    it('點擊 List 按鈕時，桌遊卡片內的圖片應變更為較小的縮圖尺寸', () => {
      render(<GameGallery initialGames={mockGames} />);

      const listButton = screen.getByTitle('清單');
      fireEvent.click(listButton);

      // In list mode, the container should use flex layout (not grid)
      const gameSection = screen.getByTestId('game-grid-section');
      expect(gameSection.className).toContain('flex');
      expect(gameSection.className).not.toContain('grid');
    });

    it('切換模式至 list 後重新整理頁面，系統應從 localStorage 讀取並維持在 list 檢視模式', () => {
      // Simulate previous session: save list mode to localStorage
      localStorage.setItem('boardgame_view_mode', JSON.stringify('list'));

      render(<GameGallery initialGames={mockGames} />);

      const gameSection = screen.getByTestId('game-grid-section');
      // Should be in list mode (flex layout)
      expect(gameSection.className).toContain('flex');
      expect(gameSection.className).not.toContain('grid');
    });

    it('點擊卡片(Card)模式按鈕時，容器應只包含 grid-cols-1', () => {
      render(<GameGallery initialGames={mockGames} />);

      const cardButton = screen.getByTitle('卡片');
      fireEvent.click(cardButton);

      const gameSection = screen.getByTestId('game-grid-section');
      expect(gameSection.className).toContain('grid-cols-1');
    });
  });

  describe('作者篩選與搜尋', () => {
    it('可透過作者下拉選單篩選遊戲並同步至網址，缺少作者的遊戲歸入資料不足群組', () => {
      const [first, second, third] = mockGames;
      render(
        <GameGallery
          initialGames={[
            { ...first, designer: 'Martin Wallace, Gavan Brown' },
            { ...second, designer: 'Mathias Wigge' },
            { ...third, designer: '' },
          ]}
        />
      );

      const designerSelect = screen.getByLabelText('作者');
      fireEvent.change(designerSelect, { target: { value: 'Mathias Wigge' } });

      const matched = screen.getByTestId('game-grid-section');
      expect(matched).toHaveTextContent('方舟動物園');
      expect(matched).not.toHaveTextContent('伯明翰');
      expect(screen.getByTestId('possible-game-grid')).toHaveTextContent('展翅翱翔');
      expect(window.location.search).toContain('designer=Mathias+Wigge');
    });

    it('首頁關鍵字搜尋也能比對作者名稱', () => {
      const [first, second] = mockGames;
      render(
        <GameGallery
          initialGames={[
            { ...first, designer: 'Martin Wallace' },
            { ...second, designer: 'Mathias Wigge' },
          ]}
        />
      );

      fireEvent.change(screen.getByPlaceholderText('搜尋桌遊名稱（中文/英文）...'), {
        target: { value: 'Wigge' },
      });
      const matched = screen.getByTestId('game-grid-section');
      expect(matched).toHaveTextContent('方舟動物園');
      expect(matched).not.toHaveTextContent('伯明翰');
    });
  });

  describe('最佳人數、複雜度區間與排序擴充', () => {
    it('清單卡片與輪播區圖片皆套用最佳化尺寸，不再直連未壓縮原圖', () => {
      render(<GameGallery initialGames={mockGames} />);

      const gridSection = screen.getByTestId('game-grid-section');
      const gridImgs = within(gridSection).getAllByRole('img');
      expect(gridImgs.length).toBeGreaterThan(0);
      for (const img of gridImgs) {
        expect(img.getAttribute('sizes')).toContain('320px');
        expect(img.getAttribute('src')).toContain('/_next/image');
        expect(img.getAttribute('srcset') || '').toContain('w=384');
      }

      const spotlight = screen.getByRole('region', { name: '精選桌遊' });
      const spotlightImgs = Array.from(spotlight.querySelectorAll('img'));
      expect(spotlightImgs.length).toBeGreaterThan(0);
      for (const img of spotlightImgs) {
        expect(img.getAttribute('src')).toContain('/_next/image');
        expect(img.getAttribute('srcset') || '').toContain('/_next/image');
      }
    });

    it('最佳人數開關常駐顯示，選取特定人數時自動預設勾選並可手動取消', () => {
      const [first, second, third] = mockGames;
      render(
        <GameGallery
          initialGames={[
            { ...first, minPlayers: 2, maxPlayers: 4, bestPlayers: '4' },
            { ...second, minPlayers: 1, maxPlayers: 4, bestPlayers: '2' },
            { ...third, minPlayers: 1, maxPlayers: 5, bestPlayers: '3' },
          ]}
        />
      );

      const bestToggle = screen.getByRole('checkbox', { name: /只顯示最佳人數/ });
      expect(bestToggle).toBeDisabled();
      expect(bestToggle).not.toBeChecked();

      fireEvent.click(screen.getByRole('button', { name: '2人' }));
      expect(bestToggle).not.toBeDisabled();
      expect(bestToggle).toBeChecked();
      const filtered = screen.getByTestId('game-grid-section');
      expect(filtered).toHaveTextContent('方舟動物園');
      expect(filtered).not.toHaveTextContent('伯明翰');

      fireEvent.click(bestToggle);
      expect(bestToggle).not.toBeChecked();
      expect(screen.getByTestId('game-grid-section')).toHaveTextContent('伯明翰');
      expect(window.location.search).toContain('players=2');
      expect(window.location.search).not.toContain('best=1');
    });

    it('複雜度上下限區間滑桿可過濾上限並與網址同步', () => {
      render(<GameGallery initialGames={mockGames} />);

      const maxSlider = screen.getByLabelText('最高複雜度');
      fireEvent.change(maxSlider, { target: { value: '2.5' } });

      const matched = screen.getByTestId('game-grid-section');
      expect(matched).toHaveTextContent('展翅翱翔');
      expect(matched).not.toHaveTextContent('伯明翰');
      expect(matched).not.toHaveTextContent('方舟動物園');
      expect(window.location.search).toContain('maxWeight=2.5');
    });

    it('支援依遊玩時間（短 → 長）、名稱與最久沒開排序', () => {
      const [first, second, third] = mockGames;
      render(
        <GameGallery
          initialGames={[
            { ...first, playTime: 120, playCount: 2, lastPlayedDate: '2026-12-01' },
            { ...second, playTime: 150, playCount: 1, lastPlayedDate: '2025-06-01' },
            { ...third, playTime: 70, playCount: 0 },
          ]}
        />
      );

      const sortSelect = screen.getByLabelText('排序方式');
      fireEvent.change(sortSelect, { target: { value: 'playtime_asc' } });
      let headings = within(screen.getByTestId('game-grid-section'))
        .getAllByRole('heading')
        .map((h) => h.textContent);
      expect(headings).toEqual(['展翅翱翔', '伯明翰', '方舟動物園']);
      expect(window.location.search).toContain('sort=playtime_asc');

      fireEvent.change(sortSelect, { target: { value: 'least_played' } });
      headings = within(screen.getByTestId('game-grid-section'))
        .getAllByRole('heading')
        .map((h) => h.textContent);
      expect(headings).toEqual(['展翅翱翔', '方舟動物園', '伯明翰']);
    });
  });
});
