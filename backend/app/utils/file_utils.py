def get_extension(filename: str) -> str:
    if not filename:
        return ""

    if filename.startswith(".") and filename.count(".") == 1:
        return ""

    for i in range(len(filename) - 1, -1, -1):
        if filename[i] == ".":
            if i == 0:
                return ""
            return filename[i:]

    return ""
