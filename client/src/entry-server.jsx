import React from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import App from './App';

export function render(url, data) {
  return renderToString(<App initialData={data} Router={StaticRouter} routerProps={{ location: url }} />);
}
