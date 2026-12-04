# GAN Cube Trainer

在 PC 上用瀏覽器連接 GAN 智慧方塊(已針對 GAN356 i Carry 2 設計)練習:打亂引導、15 秒觀察、計時、CFOP 分段統計與 2-look CFOP 教學。

## 使用

```
npm install
npm run dev
```

用 **Chrome 或 Edge** 開啟終端機顯示的網址(Web Bluetooth 只在 `localhost` 或 HTTPS 下可用)。

1. 按「連接方塊」,在清單中選 `GAN...`。
2. 第一次連線需要方塊的 MAC 位址。若瀏覽器讀不到,二選一:
   - 在 `chrome://flags` 開啟 **Experimental Web Platform features**,重新啟動瀏覽器;或
   - 在跳出的對話框輸入 MAC(GAN 手機 App 的裝置資訊,或 `chrome://bluetooth-internals` → Devices)。之後會記住。
3. 畫面上的方塊若與實體不一致:把實體方塊還原後按「設為已還原」。

沒有方塊時可按「模擬器」,用鍵盤 `U R F D L B`(加 Shift 為逆時針)操作。

## 桌面版(Electron)

同一套程式也能當桌面 App 執行,不需要瀏覽器,也不必去改 `chrome://flags`:

- `npm run electron`:建置後直接開啟視窗。
- `npm run electron:pack`:打包成免安裝的 `release/GAN Cube Trainer <版本>.exe`。
- 開發時:一個終端機跑 `npm run dev`,另一個跑 `npm run electron:dev`(載入 `localhost:5173`,可熱更新)。

按「連接方塊」後,App 會顯示自己的裝置清單(Electron 沒有瀏覽器內建的選擇視窗)。MAC 位址會先從藍牙廣播讀取;讀不到時,在 Windows / Linux 上會改用所選裝置的藍牙位址,都失敗才請你手動輸入。

桌面版的紀錄與設定存在 App 自己的資料夾,和瀏覽器版不共用(目前只能匯出,沒有匯入功能)。

## CFOP 教學

「CFOP 教學」頁列出十字範例、完整的 41 個 F2L 情況(另有 6 個入門情況)、2-look OLL / PLL 和完整 PLL,每個情況都有預覽圖。

- 沒有方塊在解的時候:點一個情況,App 會帶你把方塊轉成那個情況再練習。
- 連上方塊、白色十字完成之後:目前用得上的情況會以綠框標示,並集中列在最上面的「你的方塊現在可以用」,同時告訴你要先怎麼轉(例如 `y' U`)。點進去會直接在這顆方塊上跟著做,不會重新打亂。

## 解法提示與公式設定

「解法提示」頁會依方塊目前的狀態算出最短的 CFOP 接續解法(最少步數的十字、每次最快的一組 F2L、再接 OLL / PLL)。
頁面下方的「解法設定」可以選 PLL 類型(2-look 或完整 21 條),以及每個情況要用哪一條公式,也可以輸入自己的公式(會檢查是否真的解同一個情況)。
預設的 2-look OLL / PLL 公式取自 slowercuber.net。公式資料在 `src/tutorial/algs.ts`。

## 注意

- i Carry 2 沒有陀螺儀,畫面不會跟著整顆方塊翻轉;可用滑鼠拖曳 3D 方塊換視角。
- CFOP 分段以**白色十字**為準。打亂以白上綠前執行,還原時畫面預設白色朝下。
- 紀錄存在瀏覽器的 localStorage,可在「紀錄」頁匯出 JSON。

## 開發

- `npm test`:核心邏輯的單元測試(方塊模型、記號轉換、打亂跟隨、CFOP 分段、教學公式)。
- `npm run build`:型別檢查並建置到 `dist/`。
- Electron 的部分在 `electron/`(主程序與 preload);頁面透過 `src/cube/desktop.ts` 判斷自己是否在桌面版裡。
- push 到 `main` 時,`.github/workflows/pages.yml` 會跑測試、建置並發佈到 GitHub Pages。
- 教學情況在 `src/tutorial/cases.ts`;41 個 F2L 情況的公式在 `src/tutorial/f2l.ts`,名稱、說明和預覽圖都由公式自動產生。
