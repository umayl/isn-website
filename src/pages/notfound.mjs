export default function notFound(c) {
  return {
    path: '/404',
    file: '404.html',
    title: 'No value here',
    description: 'No page covers this address.',
    body: `
<h1>No value at this coordinate.</h1>
<p>No page covers this address. In ISN a gap is reported, never filled silently; so is this one.</p>
<ul>
<li><a href="${c.base}">The home page</a></li>
<li><a href="${c.base}learn/">Learn ISN in six steps</a></li>
<li><a href="${c.spec}">The specification</a></li>
</ul>
`,
  };
}
