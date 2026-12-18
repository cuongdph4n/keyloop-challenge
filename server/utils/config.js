const environment = process.env.NODE_ENV || "development";
const productionUri = process.env.MONGODB_URI?.trim();
const testUri = process.env.TEST_MONGODB_URI?.trim();
const PORT = process.env.PORT || 3003;
const MONGODB_URI = environment === "test" ? testUri : productionUri;

const databaseIdentity = (uri) => {
  if (typeof uri !== "string" || !uri.startsWith("mongodb")) {
    return null;
  }

  const withoutQuery = uri.split("?", 1)[0];
  const schemeEnd = withoutQuery.indexOf("://") + 3;
  const endpoint = withoutQuery.slice(schemeEnd);
  const withoutCredentials = endpoint.slice(endpoint.lastIndexOf("@") + 1);
  return withoutCredentials.replace(/\/+$/, "").toLowerCase();
};

const validate = () => {
  if (!MONGODB_URI) {
    throw new Error(
      `${environment === "test" ? "TEST_MONGODB_URI" : "MONGODB_URI"} is required`,
    );
  }

  const secret = process.env.SECRET?.trim();
  if (
    !secret ||
    secret.length < 32 ||
    /replace|change[-_ ]?me|example/i.test(secret)
  ) {
    throw new Error(
      "SECRET must be configured with a non-placeholder value of at least 32 characters",
    );
  }

  if (productionUri && testUri) {
    if (databaseIdentity(productionUri) === databaseIdentity(testUri)) {
      throw new Error(
        "MONGODB_URI and TEST_MONGODB_URI must use different databases",
      );
    }
  }
};

validate();

module.exports = { MONGODB_URI, PORT, databaseIdentity };
