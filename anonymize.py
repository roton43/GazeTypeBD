import os
import json
import pandas as pd

def normalize_key(k):
    """Normalize key names to handle variations like 'StudentId', 'student_id', 'Participant Id', etc."""
    return str(k).lower().replace('_', '').replace(' ', '')

# Possible key names that might contain the ID
ID_KEYS = {'studentid', 'participantid', 'student', 'participant', 'userid', 'id'}

def replace_id_values(obj, old_id, new_id):
    """Recursively traverse JSON object and replace ID values safely."""
    if isinstance(obj, dict):
        new_dict = {}
        for k, v in obj.items():
            # Check if the key is an ID field and the value matches the old ID
            if normalize_key(k) in ID_KEYS and str(v).strip() == str(old_id).strip():
                new_dict[k] = new_id
            else:
                new_dict[k] = replace_id_values(v, old_id, new_id)
        return new_dict
    elif isinstance(obj, list):
        return [replace_id_values(item, old_id, new_id) for item in obj]
    else:
        return obj

def anonymize_dataset(root_dir, mapping_file):
    # 1. Load the mapping from Excel
    print("Loading mapping from Excel...")
    df_mapping = pd.read_excel(mapping_file)
    
    # Clean up the mapping data (convert to string and remove whitespace)
    df_mapping['student_id'] = df_mapping['student_id'].astype(str).str.strip()
    df_mapping['participant_id'] = df_mapping['participant_id'].astype(str).str.strip()
    
    # Create a dictionary for quick lookup: { '250138': 'P001', ... }
    mapping_dict = dict(zip(df_mapping['student_id'], df_mapping['participant_id']))
    print(f"Loaded {len(mapping_dict)} mappings.\n")
    
    # 2. Traverse the root directory
    print("Starting anonymization process...")
    for item in os.listdir(root_dir):
        item_path = os.path.join(root_dir, item)
        
        # We only process directories that match an old student_id
        if os.path.isdir(item_path):
            old_id = item.strip()
            
            if old_id in mapping_dict:
                new_id = mapping_dict[old_id]
                print(f"\nProcessing folder: {old_id} -> {new_id}")
                
                # Process all JSON and JSONL files in the folder
                for file in os.listdir(item_path):
                    file_path = os.path.join(item_path, file)
                    
                    if file.endswith('.json') or file.endswith('.jsonl'):
                        print(f" Processing {file}...")
                        
                        if file.endswith('.jsonl'):
                            # Handle JSONL (line by line)
                            new_lines = []
                            with open(file_path, 'r', encoding='utf-8') as f:
                                for line in f:
                                    if line.strip():
                                        try:
                                            data = json.loads(line)
                                            data = replace_id_values(data, old_id, new_id)
                                            new_lines.append(json.dumps(data, ensure_ascii=False))
                                        except json.JSONDecodeError:
                                            new_lines.append(line.strip()) # Keep original if not valid JSON
                            
                            with open(file_path, 'w', encoding='utf-8') as f:
                                f.write('\n'.join(new_lines) + '\n')
                                
                        elif file.endswith('.json'):
                            # Handle standard JSON
                            with open(file_path, 'r', encoding='utf-8') as f:
                                try:
                                    data = json.load(f)
                                    data = replace_id_values(data, old_id, new_id)
                                    
                                    with open(file_path, 'w', encoding='utf-8') as f:
                                        json.dump(data, f, indent=4, ensure_ascii=False)
                                except json.JSONDecodeError as e:
                                    print(f" Warning: Could not parse {file}: {e}")
                                    
                # Rename the folder itself to the new anonymized ID
                new_folder_path = os.path.join(root_dir, new_id)
                if not os.path.exists(new_folder_path):
                    os.rename(item_path, new_folder_path)
                    print(f" Renamed folder '{old_id}' to '{new_id}'")
                else:
                    print(f" Warning: Folder '{new_id}' already exists. Skipping folder rename.")
                    
            else:
                print(f"\n Warning: No mapping found for folder '{old_id}'. Skipping.")

if __name__ == "__main__":

    ROOT_DIRECTORY = "second_session_csv_data"  
    
    # Path to your mapping Excel file
    MAPPING_EXCEL = "student_participant_mapping.xlsx"  
    
    # Run the anonymization
    anonymize_dataset(ROOT_DIRECTORY, MAPPING_EXCEL)
    print("\n Anonymization complete! You can now safely publish the dataset.")