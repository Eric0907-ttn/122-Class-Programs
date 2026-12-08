# Seat Arranging Program

> ### Version 1 | Created on 2026.12.08
> **100% open and random — no rigging.**

## Files
1. `seat-arrangement.html` : the main webpage
2. `algorithm.js` : the shuffling code that generates a new seating chart
3. `appearance.css` : styling, colors, and animations

## How to Test It Yourself
1. On this GitHub page, click the green **Code** button and select **Download ZIP**.
2. Unzip the file so all files stay in the **same folder**.
3. Double-click `seat-arrangement.html` (or drag it into your browser).
4. Click **GENERATE** to create a new seating chart. Click it a few times to see that every result is freshly randomized.

## How It Works (`algorithm.js`)
1. **Load current seats:** Reads the current 6×6 seating chart on the left.
2. **Record old neighbors:** For every student, saves the people currently sitting in the 8 seats around them (front, back, left, right, and diagonals).
3. **Randomly shuffle & check:** Randomly shuffles all 36 students using `Math.random()` (Fisher-Yates shuffle), then counts how many students are still sitting next to an old neighbor.
4. **Repeat until well-mixed:** If **20 or more students** still have an old neighbor, the program automatically shuffles again until **fewer than 20 students** do.
5. **Display the result:** Shows that final random arrangement on the right.

> **Want to verify?** Open `algorithm.js` directly on GitHub to inspect the code yourself — every seat is decided purely by random shuffling.
