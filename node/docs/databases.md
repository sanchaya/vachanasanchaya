# Databases

The site starts on **SQLite**, one file next to the app. **MySQL and MariaDB** are ready as a replacement. Which one is used depends only on `DATABASE`.

| | SQLite | MariaDB 10 or newer, MySQL 8 |
| --- | --- | --- |
| Automated tests | all pass | all pass on MariaDB 10.11 |
| Every kind of page opened in all roles | yes | yes, on MariaDB |
| Moving the data | both ways with `npm run import` | |
| Several app processes on one server | yes | yes |
| App on several servers | no | yes |
| Needs its own server | no | yes |

MySQL itself has not been tried. It uses the same code as MariaDB.

## Can several people edit at once?

Yes, on both. Visitors read while editors save. Two saves in the same moment wait for each other for a few thousandths of a second. When two people edit the same vachana, the second is shown both versions and chooses. The tests include twenty saves of one text at the same moment: exactly one wins, and one earlier version is kept.

## Load test

A copy of the real database (20,931 vachanas) was read, searched and studied while an administrator saved a vachana every second. That is far more editing than real life: each save empties the page store and makes the app count all words again.

The visits were 62% vachana pages, 8% vachanakara pages, 12% searches, 10% word pages and concordances, 3% comparisons and phrases, and 5% home and lists. They were spread over the whole collection, so few came from the page store.

Machine: a virtual server with 4 cores of an Intel Xeon at 2.8 GHz. The test program ran on the same machine, which lowers the figures.

| Database | Processes | Visits per second | Half within | 95% within | 99% within |
| --- | --- | --- | --- | --- | --- |
| SQLite | 1 | 62 | 7 ms | 63 ms | 167 ms |
| SQLite | 3 | 62 | 8 ms | 50 ms | 151 ms |
| SQLite | 3 | 202 | 40 ms | 244 ms | 451 ms |
| SQLite, as fast as it can | 1 | 135 to 194 | 150 to 216 ms | 239 to 388 ms | 355 to 584 ms |
| SQLite, as fast as it can | 3 | 292 to 318 | 84 to 90 ms | 210 to 238 ms | 326 to 359 ms |
| MariaDB | 1 | 62 | 8 ms | 42 ms | 62 ms |
| MariaDB, as fast as it can | 1 | 177 | 187 ms | 310 ms | 366 ms |

No request failed. With one process at full load, a few pages out of thousands took up to four seconds.

A page that is already in the store is answered about 11,000 times per second.

**What this means.** 500,000 visits a day is 6 per second on average, and about 60 per second if the busiest moments are ten times the average. That traffic figure is an assumption, not a measurement. SQLite handles it with one process, with room left. MariaDB was not faster at full load, because most of the work is in the app and not in the database.

To repeat it, on a **copy**, as it edits texts:

```sh
cp data/vachana.sqlite3 /tmp/load.sqlite3
SITE_URL=http://127.0.0.1:3005 PORT=3005 DATABASE=/tmp/load.sqlite3 npm start
node bench/load.js /tmp/load.sqlite3 http://127.0.0.1:3005 20 6,60,max
```

## When to move to MySQL or MariaDB

- The app must run on more than one server.
- Other programs need to write to the same database over the network.
- Your host backs up MySQL for you and you prefer that.

## How to move

1. Make an empty database: `CREATE DATABASE vachana2 CHARACTER SET utf8mb4;` with a user that may create tables in it.
2. Ask editors to stop, and stop the app.
3. `npm run import -- data/vachana.sqlite3 mysql://user:password@host/vachana2`. The real data took 34 seconds. Compare the counts.
4. Set `DATABASE=mysql://user:password@host/vachana2` and start the app.

Going back is the same with the two addresses exchanged and a new file name.

Do not point the app at the old Rails database. Its tables are different. Import from it instead.
