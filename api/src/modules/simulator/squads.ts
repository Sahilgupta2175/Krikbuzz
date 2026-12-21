// Six fictional franchises with fictional players. No real teams or athletes are used, so the
// simulator never misrepresents official data (docs/13 section 5.4). Any resemblance is coincidental.
export type Franchise = { name: string; players: readonly string[] };

export const FRANCHISES: readonly Franchise[] = [
  { name: 'Mumbai Monsoons', players: ['A. Rao', 'K. Mehta', 'V. Naik', 'D. Kulkarni', 'P. Sawant', 'N. Desai', 'M. Joshi', 'T. Patkar', 'S. Wagle', 'H. Bhonsle', 'L. Dhuri'] },
  { name: 'Delhi Dynamos', players: ['R. Malhotra', 'S. Bhasin', 'T. Arora', 'G. Khurana', 'M. Sethi', 'J. Anand', 'B. Tandon', 'C. Grover', 'H. Walia', 'Y. Suri', 'P. Kakkar'] },
  { name: 'Chennai Cyclones', players: ['V. Krishnan', 'S. Narayanan', 'M. Subbu', 'R. Venkat', 'K. Ganesh', 'A. Murali', 'D. Selvam', 'P. Ramesh', 'N. Balaji', 'T. Chandran', 'G. Anbu'] },
  { name: 'Kolkata Comets', players: ['S. Banerjee', 'A. Mukherjee', 'D. Chatterjee', 'R. Dasgupta', 'P. Sengupta', 'T. Ghoshal', 'B. Sarkar', 'M. Bhowmik', 'K. Haldar', 'N. Pal', 'J. Roy'] },
  { name: 'Bengaluru Blazers', players: ['N. Gowda', 'S. Hegde', 'K. Shetty', 'M. Bhat', 'R. Poojary', 'A. Kamath', 'V. Nayak', 'P. Acharya', 'D. Shenoy', 'H. Rai', 'T. Kini'] },
  { name: 'Hyderabad Hawks', players: ['A. Reddy', 'K. Naidu', 'S. Varma', 'P. Chowdary', 'M. Goud', 'R. Prasad', 'V. Raju', 'N. Sastry', 'D. Yadagiri', 'B. Mohan', 'T. Srinu'] },
];

// The five bowlers of a side are the last five in its batting order
export const BOWLER_SLOTS = [6, 7, 8, 9, 10] as const;

// Demo match n plays pairing (n - 1) % 6, so the demo cycles through varied fixtures
export const DEMO_PAIRINGS: readonly (readonly [number, number])[] = [
  [0, 1], [2, 3], [4, 5], [1, 2], [3, 4], [5, 0],
];

export function franchiseIndexByName(name: string): number {
  return FRANCHISES.findIndex((f) => f.name === name);
}
