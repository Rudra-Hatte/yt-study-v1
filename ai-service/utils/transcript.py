import sys
import json
from youtube_transcript_api import YouTubeTranscriptApi

def get_transcript(video_id):
    try:
        # First try to get default transcript
        transcript_list = YouTubeTranscriptApi.list_transcripts(video_id)
        
        # Try to find a manual or auto-generated english transcript
        try:
            transcript = transcript_list.find_transcript(['en'])
        except:
            # If no english, just get the first one available
            transcript = list(transcript_list)[0]
            
        full_transcript = " ".join([t['text'] for t in transcript.fetch()])
        
        print(json.dumps({
            "success": True,
            "transcript": full_transcript
        }))
    except Exception as e:
        print(json.dumps({
            "success": False,
            "error": str(e)
        }))

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({"success": False, "error": "Video ID not provided"}))
        sys.exit(1)
        
    video_id = sys.argv[1]
    get_transcript(video_id)
