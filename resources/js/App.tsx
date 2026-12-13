import DemoApp from "./DemoApp";
import QueueBoard from "./QueueBoard";

function App() {
  const path = window.location.pathname;
  if (path === "/queue" || path === "/queue/priority") {
    return <QueueBoard priorityOnly={path === "/queue/priority"} />;
  }
  return <DemoApp />;
}

export default App;
