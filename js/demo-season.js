// Cinco partidos federados de los Pulpos, inventados, para que sus informes tengan evolución que enseñar.
// Mismo formato que en js/demo.js. Del rival solo hay lo que toca a los Pulpos, como al apuntar un solo equipo.
// Detrás del sitio de la portería, en un gol: `a9`, pase del 9; `c`, de contraataque.
// `change`: cambio de portera en el descanso. `pens`: tanda, G gol, P parado, F fallado.
export const SEASON = [
  { rival: 'Medusas', day: '2026-11-08', change: true, periods: [`
7:36 A save 9 - 4.86 .51 .33 .51
6:58 B out - - 5.17 .25
6:20 A goal 11 - 3.2 .7 .88 .8 a4
6:15 A post 5 - 5.83 .1
6:03 B save - - 3.79 .66 .2 .67
5:28 A excl 10 - 3.05 .26
5:19 B goal - - 5.96 .32 .84 .78
4:49 B save - - 4.85 .17 .18 .19
4:18 B post - - 2.75 .26
3:34 B excl - 2 3.31 .34
3:25 A goal 5 - 4.68 .14 .91 .09 a11
3:18 A goal 3 - 5.92 .71 .8 .9 a10
3:01 A steal 2 - 4.29 .21
2:45 A loss 8 - 7.54 .88
2:24 A steal 5 - 3.55 .57
2:10 A out 11 - 8 .3
0:30 B counter - 6 7.3 .75
0:25 B out - - 3.53 .37`, `
6:48 B block - 3 4.29 .83
5:16 A counter 4 - 4.93 .68
5:05 A save 11 - 7.5 .42 .5 .6
4:49 A out 5 - 5.68 .18
4:35 B goal - - 5.8 .18 .17 .79 c
4:11 A loss 8 - 3.91 .43
3:25 B excl - 6 5.82 .9
3:20 A timeout
2:57 A block 6 - 3.23 .45
2:52 A steal 15 - 2.17 .15
2:47 B counter - 2 8.74 .37
2:26 B goal - - 2.19 .78 .93 .15
1:30 A loss 11 - 7 .5
1:07 B goal - - 2.3 .46 .82 .86
1:02 A steal 4 - 3.9 .44
0:57 B out - - 5.41 .63
0:52 B goal - - 4.43 .65 .8 .77
0:43 B counter - 9 5.48 .66
0:38 A counter 7 - 3.01 .59`, `
7:27 B excl - 2 6.67 .36
7:07 B excl - 5 4.08 .65
7:00 A goal 6 - 3.29 .43 .89 .3 a2
6:52 A steal 5 - 5.12 .18
6:46 A out 12 - 4.18 .41
6:18 A steal 7 - 4.88 .58
6:13 B save - - 3.3 .22 .27 .33
6:08 A save 6 - 3.06 .47 .56 .45
6:00 B excl - 11 3 .6
5:55 A out 8 - 6.7 .59
4:45 B excl - 6 8.36 .14
2:44 A out 11 - 6.6 .1
2:22 B post - - 6.96 .22
2:03 B counter - 15 4.88 .31
1:24 B save - - 4.99 .54 .73 .3
1:19 B save - - 3.62 .75 .24 .29
0:51 B save - - 6.21 .23 .15 .84
0:38 B goal - - 5.96 .82 .78 .68`, `
7:41 A out 5 - 4.7 .12
7:12 B goal - - 4.38 .83 .5 .83
6:51 A save 2 - 7.55 .23 .47 .86
6:33 A loss 7 - 6.66 .63
6:08 A excl 2 - 5.51 .9
5:10 A steal 11 - 7 .4
4:28 A block 3 - 5.74 .68
4:02 A excl 10 - 5.75 .83
3:00 A excl 11 - 4 .5
2:53 A goal 5 - 4.46 .43 .83 .11 c
2:23 A loss 3 - 6.79 .37
1:48 A goal 3 - 3.15 .85 .17 .17 a6
1:35 B timeout
1:22 B post - - 7.73 .58
1:16 B block - 4 3.94 .3
1:11 B save - - 3.58 .12 .4 .37
1:06 A loss 11 - 8 .3
1:01 B goal - - 5.96 .73 .93 .19
0:39 B counter - 6 4.23 .18
0:11 B goal - - 3.7 .42 .26 .28
0:06 A save 12 - 2.11 .41 .43 .76`] },
  { rival: 'Nutrias', day: '2026-11-15', change: false, periods: [`
7:34 B excl - 4 6.42 .7
7:20 B post - - 5.08 .19
6:40 B save - - 3.94 .33 .76 .84
6:35 A counter 5 - 2.1 .88
6:17 B out - - 6.89 .66
6:10 B save - - 7.5 .71 .4 .24
5:53 B excl - 2 8.45 .41
5:40 A save 11 - 3.6 .9 .8 .7
5:18 A steal 9 - 3.22 .11
4:36 B excl - 10 6.66 .34
4:29 A goal 9 - 3.27 .32 .1 .66 a11
4:23 A save 8 - 8.64 .5 .64 .63
4:17 A goal 10 - 6.96 .93 .15 .77
4:01 B goal - - 6.68 .64 .83 .78 c
3:46 A excl 3 - 3.04 .89
3:36 A save 9 - 5.83 .29 .52 .65
1:44 A out 2 - 8.82 .11
1:15 A steal 11 - 6 .3
0:05 A counter 5 - 3.9 .11`, `
7:54 A loss 14 - 5.24 .53
7:30 A out 7 - 7.94 .23
7:25 B save - - 7.04 .17 .61 .72
7:20 B save - - 4.13 .46 .86 .34
6:51 A loss 2 - 8.27 .62
6:46 A save 9 - 6.82 .4 .48 .43
6:30 A goal 11 - 2.6 .84 .1 .82 a7 c
6:13 A save 6 - 4.8 .55 .61 .56
5:16 A excl 8 - 2.35 .59
5:11 A out 2 - 5.19 .3
3:49 A save 9 - 4.94 .39 .72 .67
3:20 A loss 11 - 6 .6
3:13 A post 7 - 5.22 .04
2:56 A excl 8 - 6.81 .69
2:40 B excl - 12 2.41 .37
2:27 A goal 9 - 3.76 .26 .93 .06 a10
1:58 A counter 2 - 8.33 .12
0:59 A loss 3 - 6.62 .33
0:09 A save 2 - 8.08 .07 .34 .53`, `
7:28 B out - - 5.73 .7
6:35 A excl 9 - 7.9 .16
6:30 A goal 3 - 5.36 .95 .83 .13 a2 c
6:11 B block - 5 8.22 .41
5:05 B save - - 4.33 .32 .41 .86
5:00 A out 11 - 9 .6
4:49 A excl 7 - 2.77 .32
4:44 A save 5 - 3.73 .4 .48 .79
4:38 B excl - 4 8.23 .56
4:33 B out - - 5.32 .36
4:28 A loss 2 - 5.67 .54
4:23 A loss 10 - 3.35 .57
3:40 A timeout
3:19 A out 8 - 9.7 .6
3:14 A save 4 - 10.98 .55 .45 .17
3:01 A save 8 - 8.75 .7 .74 .64
2:37 A counter 5 - 4.97 .89
2:31 A save 10 - 7.31 .93 .39 .4
2:26 A yellow 8
1:50 B block - 11 5 .6
1:44 B timeout
0:44 B out - - 4.63 .67`, `
7:43 A save 5 - 6.74 .1 .39 .42
7:30 A steal 8 - 8.18 .11
7:23 B out - - 2.11 .47
6:19 B excl - 12 3.83 .43
6:10 A goal 11 - 6.9 .46 .9 .15
6:05 A steal 9 - 2.63 .79
4:35 A goal 12 - 2.96 .39 .84 .88 a6
4:15 B out - - 3.69 .78
3:18 B excl - 7 5.54 .16
2:20 A counter 11 - 3 .5
2:13 A out 7 - 7.23 .1
1:59 A out 9 - 6.43 .18
1:46 A save 5 - 3.4 .29 .34 .39
1:40 B counter - 9 8.59 .62
0:59 A goal 8 - 6.81 .71 .93 .18 a9
0:50 B goal - - 2.75 .57 .91 .9
0:44 A goal 4 - 5.7 .45 .17 .75 a3
0:39 A save 11 - 7 .2 .45 .7
0:34 B goal - - 6.97 .43 .82 .61
0:19 A out 7 - 7.63 .11`] },
  { rival: 'Delfines', day: '2026-11-22', change: true, pens: 'GG GP PG GF GG', periods: [`
7:36 A goal 6 - 3.38 .35 .17 .88 a11
7:31 B save - - 5 .3 .56 .11
7:26 A save 9 - 6.87 .2 .34 .42
7:09 A loss 6 - 3.25 .57
6:50 B excl - 11 3 .7
6:35 A goal 11 - 4.5 .85 .92 .85
6:30 B save - - 7.51 .45 .9 .68
5:11 A counter 8 - 7.13 .16
4:20 A save 7 - 7.09 .31 .68 .53
4:03 A goal 4 - 6.56 .65 .88 .34 a7
3:44 A excl 5 - 6.9 .14
3:29 B goal - - 6 .86 .08 .1
3:17 A post 2 - 5.5 .06
2:36 B save - - 5.04 .26 .26 .66
2:23 B excl - 3 5.1 .53
1:36 B goal - - 2.52 .85 .86 .29 c
1:09 B goal - - 5.27 .16 .54 .61 c
0:54 B block - 3 6.82 .79
0:06 B save - - 8.77 .14 .55 .84`, `
7:47 B counter - 9 6.78 .15
6:39 B save - - 3.58 .3 .14 .87
6:25 B goal - - 6.44 .61 .86 .79
6:04 A loss 8 - 3.15 .13
5:09 A block 6 - 5.51 .62
4:42 B post - - 7.39 .86
4:37 A goal 11 - 2.5 .55 .15 .2 a10 c
3:55 A excl 8 - 2.77 .3
3:32 B save - - 7.52 .15 .4 .79
3:27 B out - - 8.28 .85
2:18 A excl 10 - 8.27 .36
1:53 B excl - 4 2.58 .81
1:44 A goal 7 - 5.28 .25 .96 .12 a2
1:34 A excl 8 - 2.4 .59
1:27 B goal - - 4.22 .42 .8 .28
1:05 A post 11 - 6.8 .35
0:35 A out 4 - 10.2 .47
0:21 A loss 10 - 7.79 .31
0:13 B save - - 2.93 .57 .77 .85`, `
6:58 A excl 7 - 6.57 .73
6:50 B save - - 2.25 .2 .25 .1
6:44 B goal - - 6.95 .18 .91 .27
6:21 A block 10 - 7.01 .74
6:15 A steal 11 - 8 .5
6:09 A out 7 - 5.21 .04
5:54 A save 7 - 7.05 .07 .33 .6
5:49 A loss 4 - 8.7 .66
5:39 B excl - 7 4.53 .75
5:34 B excl - 5 7.34 .22
5:18 A out 8 - 8.24 .62
4:23 A loss 6 - 6.6 .42
4:15 B out - - 8.81 .79
3:51 B excl - 4 7.66 .82
3:30 A save 11 - 4.2 .22 .62 .4
3:10 B block - 7 3.87 .85
2:56 A out 2 - 6.17 .22
2:51 A save 9 - 4.01 .32 .49 .43
2:30 A post 4 - 7.59 .64
1:15 A excl 15 - 8.16 .77
0:50 B block - 11 4 .4`, `
7:03 A goal 7 - 3.37 .11 .07 .89
6:53 B excl - 4 8.47 .86
6:48 B save - - 5.76 .1 .57 .65
6:43 B save - - 5.42 .8 .47 .15
6:38 A out 3 - 4.65 .67
6:25 A excl 6 - 7.88 .25
5:50 A excl 15 - 5.19 .64
5:25 A loss 11 - 7 .7
4:34 B save - - 3.36 .58 .51 .63
4:25 A excl 7 - 6.62 .8
4:00 A counter 2 - 8.4 .37
3:55 A timeout
3:50 A loss 2 - 2.64 .14
3:12 A save 7 - 7.2 .21 .69 .56
2:39 B goal - - 2.36 .21 .78 .76
2:34 A save 8 - 7.45 .61 .67 .72
2:05 A goal 11 - 5 .9 .84 .68 a6
1:53 B timeout
1:45 A excl 5 - 7.84 .71
0:35 A out 9 - 6.28 .31`] },
  { rival: 'Tiburones', day: '2026-11-29', change: false, periods: [`
6:32 A loss 10 - 3.23 .21
5:07 A excl 10 - 3.84 .15
5:00 B goal - - 6.59 .65 .9 .6
4:55 A save 8 - 8.23 .49 .6 .61
4:50 B goal - - 3.89 .33 .28 .7
4:32 B post - - 8.05 .67
4:27 A save 11 - 5.6 .85 .82 .3
4:18 A save 9 - 4.99 .44 .6 .22
3:48 A goal 10 - 7.9 .74 .04 .82 a4
2:55 B out - - 5.98 .67
2:46 A save 3 - 4.62 .79 .4 .22
2:26 A goal 10 - 4.9 .73 .14 .15 a7 c
1:49 A loss 4 - 7.81 .32
1:44 B counter - 7 8.29 .23
1:39 A excl 11 - 4 .4
0:53 B save - - 2.15 .61 .13 .12
0:48 B out - - 8.6 .57
0:40 B out - - 4.89 .53
0:14 A loss 12 - 8.12 .89`, `
7:39 A save 3 - 6.9 .74 .63 .74
7:25 A steal 9 - 6.21 .47
5:50 A save 11 - 9 .38 .5 .75
5:45 B excl - 5 6.14 .21
5:25 B post - - 4.54 .23
5:13 B goal - - 5.07 .19 .1 .35 c
4:59 B goal - - 4.38 .48 .89 .69
4:26 B save - - 6.42 .29 .42 .11
4:20 A timeout
4:01 B excl - 6 3.17 .87
3:50 A goal 5 - 2.29 .19 .06 .35
3:39 B post - - 8.71 .89
3:26 B save - - 4.18 .51 .56 .68
3:04 A save 4 - 8.66 .61 .46 .76
2:59 A post 12 - 5.7 .59
2:34 A steal 14 - 3.57 .27
2:29 A steal 11 - 6 .6
1:12 B excl - 6 5.46 .7
0:22 A post 3 - 5.94 .75
0:17 A post 4 - 10.9 .57
0:12 B goal - - 8.92 .43 .13 .18
0:07 A save 10 - 8.07 .6 .5 .25`, `
7:48 A loss 7 - 5.15 .29
7:36 B excl - 12 3.67 .14
7:31 B excl - 7 4.61 .17
7:17 A goal 9 - 4.99 .52 .05 .31 a10
6:40 B penFoul - 11 2.5 .5
5:25 B save - - 2.34 .25 .18 .18
5:04 B post - - 2.03 .11
4:52 B counter - 10 5.09 .12
4:37 A goal 5 - 2.15 .34 .19 .08 a2 c
4:20 A steal 10 - 2.95 .31
4:13 A out 7 - 7.47 .04
4:08 A goal 11 - 3.9 .76 .16 .7 a6
3:26 A loss 5 - 4.68 .84
2:40 B save - - 6.39 .76 .59 .13
2:14 B goal - - 3.58 .64 .93 .68
2:02 B timeout
1:20 A block 11 - 6.5 .55
0:51 B out - - 4.1 .42
0:46 B save - - 7.9 .21 .87 .2
0:41 A save 8 - 6.77 .74 .57 .17`, `
5:58 A steal 5 - 7.14 .82
5:31 B post - - 7.65 .87
4:48 B goal - - 7.44 .29 .56 .28
4:43 A block 6 - 5.31 .63
3:59 A out 2 - 8.18 .05
3:54 A block 4 - 9.48 .37
3:45 B excl - 11 3 .4
3:34 A goal 6 - 3.92 .58 .9 .16 a9
3:23 A steal 10 - 2.21 .32
3:16 A out 7 - 4.21 .13
2:39 B save - - 5.7 .64 .44 .88
2:34 A excl 8 - 3.22 .45
1:29 A post 2 - 7.14 .05
1:12 A counter 12 - 7.09 .46
1:00 A goal 11 - 4.8 .3 .1 .2 a3
0:50 A excl 10 - 2.83 .55
0:20 A save 9 - 6.11 .5 .8 .69`] },
  { rival: 'Marlines', day: '2026-12-13', change: false, periods: [`
7:12 A save 10 - 8.56 .92 .21 .54
7:07 A steal 2 - 5.24 .55
7:00 A steal 11 - 9 .4
6:48 A goal 11 - 2 .6 .5 .9 a4
5:57 A steal 5 - 4.35 .43
5:23 A save 15 - 4.59 .74 .7 .52
5:07 B save - - 5.42 .48 .07 .15
5:01 B save - - 5.91 .32 .92 .24
4:51 A loss 14 - 7.64 .12
3:09 B save - - 2.5 .61 .42 .69
2:20 B excl - 11 3 .6
2:15 A goal 9 - 5.2 .26 .15 .82
2:10 B save - - 8.73 .44 .49 .76
1:58 A out 3 - 4.25 .94
1:48 A out 9 - 6.83 .32
1:32 A out 4 - 8.16 .41
1:31 A excl 10 - 3.31 .29
1:27 B goal - - 7.51 .84 .12 .79
0:50 A goal 3 - 2.7 .83 .78 .15 a7 c
0:38 A loss 7 - 8.22 .7
0:20 A out 14 - 6.78 .4
0:08 A excl 5 - 2.75 .44`, `
6:58 A loss 6 - 4.94 .79
6:53 A goal 6 - 2 .4 .14 .34 a10
5:33 A block 6 - 4.8 .43
5:28 B counter - 12 8.59 .71
5:15 A out 11 - 5.2 .93
4:53 B excl - 15 6.57 .42
4:24 A excl 10 - 5.91 .65
4:09 A goal 10 - 6.84 .79 .94 .33 a11 c
3:57 A goal 7 - 3.74 .16 .16 .23
3:08 A block 5 - 3.78 .23
2:30 A out 6 - 4.67 .65
1:57 A goal 15 - 2 .77 .83 .07 a6 c
1:47 A out 12 - 2.07 .54
1:36 A goal 4 - 6.35 .45 .83 .19 a9
0:55 B block - 11 5 .3
0:50 A save 4 - 10.66 .36 .76 .65
0:13 B counter - 2 7.47 .14
0:01 A goal 4 - 19.5 .45 .5 .2 a3`, `
7:32 B excl - 14 2.6 .81
6:24 A block 4 - 7.85 .56
6:09 A goal 4 - 7.82 .66 .9 .73 a5
6:04 A save 11 - 8.4 .7 .7 .8
5:10 B goal - - 7.8 .31 .91 .82 c
4:50 B block - 8 7.08 .31
4:40 A timeout
4:34 B save - - 7.16 .12 .25 .73
4:29 A loss 7 - 7.53 .35
4:24 B excl - 5 5.6 .59
4:19 A save 5 - 6.29 .26 .38 .48
4:00 B out - - 5.81 .26
3:41 B block - 7 8.89 .84
3:36 B counter - 12 6.32 .89
2:46 B out - - 5.3 .87
2:41 A steal 3 - 7.03 .55
2:36 A goal 11 - 4.2 .74 .86 .12 a8
1:28 B excl - 10 6.88 .47
0:14 A steal 7 - 6.22 .82`, `
7:51 A steal 10 - 3.02 .68
7:46 B save - - 8.36 .8 .17 .7
6:40 A save 10 - 9.2 .8 .71 .5
5:46 A loss 10 - 5.36 .35
5:31 A goal 6 - 3.54 .48 .11 .3 a12
5:26 A penGoal 11 - - - .12 .85
5:21 A save 12 - 2.12 .68 .72 .62
3:10 A steal 11 - 7 .5
2:51 B goal - - 4.62 .77 .78 .71
2:46 B goal - - 2.66 .7 .83 .15
2:34 B goal - - 8.17 .16 .19 .31
2:11 B timeout
2:06 A block 4 - 9.36 .45
1:48 B block - 10 4.08 .29
1:23 B goal - - 7.95 .83 .88 .63
1:18 A goal 9 - 2.24 .23 .2 .89 a4
1:03 A goal 2 - 6.85 .23 .08 .2 a7
0:43 B save - - 4.5 .19 .87 .22
0:30 A loss 11 - 5 .5`] },
];
