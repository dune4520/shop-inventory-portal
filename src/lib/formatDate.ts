const dateFormatter = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeZone: "UTC"
});

const dateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC"
});

export function formatDate(value: Date | null | undefined, emptyValue = "—") {
  if (!value) {
    return emptyValue;
  }

  return dateFormatter.format(value);
}

export function formatDateTime(value: Date | null | undefined, emptyValue = "—") {
  if (!value) {
    return emptyValue;
  }

  return dateTimeFormatter.format(value);
}
