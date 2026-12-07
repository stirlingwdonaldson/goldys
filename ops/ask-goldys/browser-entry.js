import { startBrowserRun } from './browser-runner.js';
import questions from '../../agent-worker/test/query-breadth.json';
void startBrowserRun(questions).catch(error => console.error(error.message));
