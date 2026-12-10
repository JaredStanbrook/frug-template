// Bare on purpose: semantic HTML, no classes. Styled by <main data-kit>.
export const ExamplePage = ({ email }: { email: string }) => (
  <section id="example-page">
    <h1>Example kit</h1>
    <p>Signed in as {email}.</p>
  </section>
);
