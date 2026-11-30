const React = require('react');
const { QueryClient, QueryClientProvider } = require('@tanstack/react-query');
const { RootNavigator } = require('./src/navigation/RootNavigator');

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30000, refetchOnWindowFocus: false },
  },
});

function App() {
  return React.createElement(
    QueryClientProvider,
    { client: queryClient },
    React.createElement(RootNavigator),
  );
}

module.exports = App;
module.exports.default = App;
