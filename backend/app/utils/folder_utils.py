def generate_ltree_path(folder_id: str, parent_path: str):
    clean_id = folder_id.replace("-", "_")
    return f"{parent_path}.{clean_id}"
